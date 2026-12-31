<?php
namespace App\Services;

use App\Models\Business;
use App\Models\Document;
use App\Models\Product;
use App\Support\Tenant;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DocumentService
{
    public function __construct(private StockService $stock) {}

    /** @param bool $setsPrices false for selling roles: product lines use the shop price and no discount */
    public function create(array $data, int $userId, bool $setsPrices): Document
    {
        return DB::transaction(function () use ($data, $userId, $setsPrices) {
            $cents = 0;
            $items = [];
            foreach ($data['items'] as $line) {
                $product = empty($line['product_id']) ? null : Product::findOrFail($line['product_id']);
                $quantity = round((float) $line['quantity'], 2);
                if ($product?->prescription_only) {
                    throw ValidationException::withMessages(['items' => "{$product->name} needs a prescription. Sell it at the till."]);
                }
                if ($product && $quantity !== floor($quantity)) {
                    throw ValidationException::withMessages(['items' => "Use a whole number for {$product->name}."]);
                }
                $price = $product && ! $setsPrices ? (float) $product->selling_price : (float) $line['unit_price'];
                $total = (int) round($quantity * (int) round($price * 100));
                $cents += $total;
                $items[] = [
                    'product_id' => $product?->id,
                    'description' => $line['description'] ?? $product?->name,
                    'quantity' => $quantity, 'unit_price' => $this->money((int) round($price * 100)),
                    'line_total' => $this->money($total),
                ];
            }

            $discount = $setsPrices ? (int) round(($data['discount'] ?? 0) * 100) : 0;
            if ($discount > $cents) {
                throw ValidationException::withMessages(['discount' => 'The discount is larger than the total.']);
            }

            return $this->save($data['type'], [
                'customer_name' => $data['customer_name'], 'customer_phone' => $data['customer_phone'] ?? null,
                'due_date' => $data['due_date'] ?? null, 'location_id' => $data['location_id'] ?? null,
                'notes' => $data['notes'] ?? null, 'items' => $items,
                'subtotal' => $this->money($cents), 'discount' => $this->money($discount),
                'total' => $this->money($cents - $discount),
            ], $userId);
        });
    }

    /** Turns an open quotation into an invoice at the quoted prices. */
    public function convert(int $id, ?int $locationId, ?string $dueDate, int $userId): Document
    {
        return DB::transaction(function () use ($id, $locationId, $dueDate, $userId) {
            $quote = $this->locked($id);
            if ($quote->type !== 'quotation' || $quote->status !== 'open') {
                throw ValidationException::withMessages(['status' => 'Only an open quotation can be invoiced.']);
            }
            $invoice = $this->save('invoice', [
                ...$quote->only(['customer_name', 'customer_phone', 'notes', 'items', 'subtotal', 'discount', 'total']),
                'location_id' => $locationId, 'due_date' => $dueDate, 'quotation_id' => $quote->id,
            ], $userId);
            $quote->update(['status' => 'converted']);

            return $invoice;
        });
    }

    public function pay(int $id, array $data, int $userId): Document
    {
        return DB::transaction(function () use ($id, $data, $userId) {
            $invoice = $this->locked($id);
            $paid = $this->cents($invoice->amount_paid);
            $amount = $this->cents($data['amount']);
            if ($invoice->type !== 'invoice' || $invoice->status === 'cancelled') {
                throw ValidationException::withMessages(['status' => 'Payments can only be recorded on an invoice.']);
            }
            if ($amount > $this->cents($invoice->total) - $paid) {
                throw ValidationException::withMessages(['amount' => 'That is more than the balance.']);
            }
            DB::table('document_payments')->insert([
                'document_id' => $invoice->id, 'user_id' => $userId, 'amount' => $this->money($amount),
                'method' => $data['method'], 'reference' => $data['reference'] ?? null,
                'created_at' => now(), 'updated_at' => now(),
            ]);
            $invoice->update(['amount_paid' => $this->money($paid + $amount),
                'status' => $paid + $amount >= $this->cents($invoice->total) ? 'paid' : 'part_paid']);

            return $invoice;
        });
    }

    /** Cancels a quotation, or an unpaid invoice and puts its goods back. */
    public function cancel(int $id, int $userId): Document
    {
        return DB::transaction(function () use ($id, $userId) {
            $document = $this->locked($id);
            if (! in_array($document->status, ['open', 'unpaid'], true)) {
                throw ValidationException::withMessages(['status' => 'Paid or converted documents cannot be cancelled.']);
            }
            if ($document->type === 'invoice') {
                $this->moveStock($document, 1, 'return', $userId);
                \App\Models\ProductSerial::where('document_id', $document->id)->update(['document_id' => null, 'warranty_ends_on' => null]);
            }
            $document->update(['status' => 'cancelled']);

            return $document;
        });
    }

    private function save(string $type, array $fields, int $userId): Document
    {
        // Locking the business row means two people can never get the same number.
        $business = Business::lockForUpdate()->findOrFail(Tenant::id());
        $sequence = 1 + (int) Document::where('type', $type)->lockForUpdate()->max('sequence');

        $costs = null;
        if ($type === 'invoice') {
            $prices = Product::whereIn('id', collect($fields['items'])->pluck('product_id')->filter())->pluck('cost_price', 'id');
            // Service lines cost nothing.
            $costs = array_map(fn ($line) => (float) ($prices[$line['product_id'] ?? 0] ?? 0), $fields['items']);
        }

        $document = Document::create($fields + [
            'costs' => $costs,
            'type' => $type, 'sequence' => $sequence,
            'number' => ($type === 'invoice' ? 'INV-' : 'QUO-').str_pad((string) $sequence, 4, '0', STR_PAD_LEFT),
            'status' => $type === 'invoice' ? 'unpaid' : 'open',
            'issue_date' => now('Africa/Nairobi')->toDateString(),
            'currency_code' => $business->currency_code, 'user_id' => $userId,
        ]);

        // An invoice means the goods have gone out; a quotation is only an offer.
        if ($type === 'invoice') {
            $this->moveStock($document, -1, 'sale', $userId);
        }

        return $document->refresh();
    }

    private function moveStock(Document $document, int $direction, string $type, int $userId): void
    {
        $goods = collect($document->items)->whereNotNull('product_id')->groupBy('product_id')->sortKeys();
        if ($goods->isEmpty()) {
            return;
        }
        if (! $document->location_id) {
            throw ValidationException::withMessages(['location_id' => 'Choose where the goods come from.']);
        }
        foreach ($goods as $productId => $lines) {
            $this->stock->move($document->location_id, (int) $productId, $direction * (int) $lines->sum('quantity'),
                $type, $userId, $document->number);
        }
    }

    private function locked(int $id): Document
    {
        return Document::lockForUpdate()->findOrFail($id);
    }

    private function cents(mixed $money): int
    {
        return (int) round($money * 100);
    }

    private function money(int $cents): string
    {
        return number_format($cents / 100, 2, '.', '');
    }
}
