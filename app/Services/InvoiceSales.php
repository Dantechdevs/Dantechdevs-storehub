<?php
namespace App\Services;

use App\Models\Document;
use Illuminate\Database\Eloquent\Builder;

/** Invoices as sales, for every report. Quotations and cancelled invoices are not sales. */
class InvoiceSales
{
    /** @param string $from first day, $to last day, as Y-m-d in the shop's time zone */
    public static function between(string $from, string $to): Builder
    {
        return Document::where('type', 'invoice')->where('status', '!=', 'cancelled')
            ->whereDate('issue_date', '>=', $from)->whereDate('issue_date', '<=', $to);
    }

    /** One object per invoice line, shaped like an order line. */
    public static function lines(string $from, string $to): iterable
    {
        foreach (self::between($from, $to)->lazyById() as $invoice) {
            foreach ($invoice->items as $i => $item) {
                yield (object) [
                    'product_id' => $item['product_id'] ?? 'service:'.$item['description'],
                    'name' => $item['description'],
                    'quantity' => $item['quantity'],
                    'line_total' => (float) $item['line_total'],
                    'cost_price' => $invoice->costs[$i] ?? null,
                    'subtotal' => (float) $invoice->subtotal,
                    'discount_total' => (float) $invoice->discount,
                    'day' => substr($invoice->issue_date, 0, 10),
                ];
            }
        }
    }

    /** Money customers still owe on invoices, whenever they were made. */
    public static function owed(string $today): array
    {
        $open = Document::where('type', 'invoice')->whereIn('status', ['unpaid', 'part_paid'])
            ->get(['id', 'total', 'amount_paid', 'due_date']);
        $balance = fn ($invoices) => round($invoices->sum(fn ($d) => (float) $d->total - (float) $d->amount_paid), 2);
        $late = $open->filter(fn ($d) => $d->due_date && substr($d->due_date, 0, 10) < $today);

        return [
            'amount' => $balance($open), 'invoices' => $open->count(),
            'overdue_amount' => $balance($late), 'overdue_invoices' => $late->count(),
        ];
    }
}
