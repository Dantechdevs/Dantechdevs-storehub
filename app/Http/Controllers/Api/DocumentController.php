<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\Document;
use App\Models\PaymentAccount;
use App\Services\DocumentService;
use App\Support\Permissions;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Quotations and invoices for shop customers. */
class DocumentController
{
    public function index(Request $request)
    {
        Permissions::authorize($request, 'orders.view');
        $data = $request->validate(['type' => 'required|in:quotation,invoice', 'search' => 'nullable|string|max:100']);

        return Document::where('type', $data['type'])
            ->when($data['search'] ?? null, fn ($q, $s) => $q->where(fn ($w) => $w
                ->where('number', 'like', "%$s%")->orWhere('customer_name', 'like', "%$s%")))
            ->latest('id')->paginate(20);
    }

    /** Everything needed to print it. */
    public function show(Request $request, int $id)
    {
        Permissions::authorize($request, 'orders.view');
        $document = Document::findOrFail($id);
        $business = Business::findOrFail(Tenant::id());
        $account = PaymentAccount::active();

        return ['data' => [
            ...$document->toArray(),
            'business' => $business->only(['name', 'phone', 'email', 'address']),
            'mpesa' => $account ? ['type' => $account->account_type,
                'number' => $account->account_type === 'till' ? $account->till_number : $account->shortcode] : null,
            'payments' => DB::table('document_payments')->where('document_id', $document->id)
                ->orderBy('id')->get(['amount', 'method', 'reference', 'created_at']),
        ]];
    }

    public function store(Request $request, DocumentService $documents)
    {
        Permissions::authorize($request, 'sales.manage');
        $owned = fn (string $table) => Rule::exists($table, 'id')->where('business_id', Tenant::id());
        $data = $request->validate([
            'type' => 'required|in:quotation,invoice',
            'customer_name' => 'required|string|max:120',
            'customer_phone' => 'nullable|string|max:30',
            'due_date' => 'nullable|date_format:Y-m-d',
            'location_id' => ['nullable', 'integer', $owned('locations')],
            'discount' => 'nullable|numeric|min:0|max:999999999',
            'notes' => 'nullable|string|max:1000',
            'items' => 'required|array|min:1|max:100',
            'items.*.product_id' => ['nullable', 'integer', $owned('products')],
            'items.*.description' => 'required_without:items.*.product_id|nullable|string|max:200',
            'items.*.quantity' => 'required|numeric|min:0.01|max:1000000',
            'items.*.unit_price' => 'required|numeric|min:0|max:999999999',
        ]);

        return response()->json(['data' => $documents->create($data, $request->user()->id,
            Permissions::allows($request, 'costs.view'))], 201);
    }

    public function invoice(Request $request, int $id, DocumentService $documents)
    {
        Permissions::authorize($request, 'sales.manage');
        $data = $request->validate([
            'location_id' => ['nullable', 'integer', Rule::exists('locations', 'id')->where('business_id', Tenant::id())],
            'due_date' => 'nullable|date_format:Y-m-d',
        ]);

        return response()->json(['data' => $documents->convert($id, $data['location_id'] ?? null,
            $data['due_date'] ?? null, $request->user()->id)], 201);
    }

    public function pay(Request $request, int $id, DocumentService $documents)
    {
        Permissions::authorize($request, 'sales.manage');
        $data = $request->validate([
            'amount' => 'required|numeric|min:0.01|max:999999999',
            'method' => 'required|in:cash,mpesa,bank',
            'reference' => 'nullable|string|max:60',
        ]);

        return ['data' => $documents->pay($id, $data, $request->user()->id)];
    }

    public function cancel(Request $request, int $id, DocumentService $documents)
    {
        Permissions::authorize($request, 'sales.manage');

        return ['data' => $documents->cancel($id, $request->user()->id)];
    }
}
