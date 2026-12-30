<?php
namespace App\Services;

use App\Models\Business;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Support\Tenant;

/**
 * The only things the AI can look at. Each tool is read-only, runs through the tenant-scoped
 * models, takes tiny validated arguments, and returns a small summary. The model never sees SQL,
 * other businesses, cost prices, customer details or credentials.
 */
class AiTools
{
    public function definitions(): array
    {
        return [
            $this->tool('sales_summary', 'Number of orders, sales total and discounts given for a period.',
                ['period' => ['type' => 'string', 'enum' => ['today', 'week', 'month']]], ['period']),
            $this->tool('top_products', 'Best-selling products by units sold over the last N days.',
                ['days' => ['type' => 'integer', 'minimum' => 1, 'maximum' => 90], 'limit' => ['type' => 'integer', 'minimum' => 1, 'maximum' => 10]], ['days']),
            $this->tool('low_stock', 'Products whose total stock is at or below a threshold.',
                ['threshold' => ['type' => 'integer', 'minimum' => 0, 'maximum' => 1000]], []),
        ];
    }

    public function run(string $name, array $args): array
    {
        return match ($name) {
            'sales_summary' => $this->salesSummary((string) ($args['period'] ?? 'today')),
            'top_products' => $this->topProducts((int) ($args['days'] ?? 30), (int) ($args['limit'] ?? 5)),
            'low_stock' => $this->lowStock((int) ($args['threshold'] ?? 5)),
            default => ['error' => 'Unknown tool.'],
        };
    }

    private function salesSummary(string $period): array
    {
        $business = Business::findOrFail(Tenant::id());
        $tz = $business->timezone ?: 'Africa/Nairobi';
        $from = match ($period) {
            'week' => now($tz)->startOfWeek(),
            'month' => now($tz)->startOfMonth(),
            default => now($tz)->startOfDay(),
        };
        $orders = fn () => Order::where('status', '!=', 'cancelled')->where('created_at', '>=', $from->copy()->utc());

        $invoices = fn () => InvoiceSales::between($from->toDateString(), now($tz)->toDateString());

        return [
            'period' => in_array($period, ['week', 'month'], true) ? $period : 'today',
            'currency' => $business->currency_code,
            'orders' => $orders()->count(),
            'invoices' => $invoices()->count(),
            'sales_total' => number_format((float) $orders()->sum('total') + $invoices()->sum('total'), 2, '.', ''),
            'discounts_given' => number_format((float) $orders()->sum('discount_total') + $invoices()->sum('discount'), 2, '.', ''),
        ];
    }

    private function topProducts(int $days, int $limit): array
    {
        $days = max(1, min(90, $days));
        $limit = max(1, min(10, $limit));

        $rows = OrderItem::join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.status', '!=', 'cancelled')
            ->where('orders.created_at', '>=', now()->subDays($days))
            ->groupBy('order_items.product_id', 'order_items.name')
            ->selectRaw('order_items.name as name, SUM(order_items.quantity) as units, SUM(order_items.line_total) as revenue')
            ->orderByDesc('units')->limit($limit)->get();

        return ['days' => $days, 'products' => $rows->map(fn ($r) => [
            'name' => $r->name, 'units_sold' => (int) $r->units,
            'revenue' => number_format((float) $r->revenue, 2, '.', ''),
        ])->all()];
    }

    private function lowStock(int $threshold): array
    {
        $threshold = max(0, min(1000, $threshold));
        $stock = '(select COALESCE(SUM(quantity), 0) from inventories where inventories.product_id = products.id)';

        $rows = Product::query()->select(['products.id', 'products.name'])
            ->selectRaw("$stock as stock")->whereRaw("$stock <= ?", [$threshold])
            ->orderByRaw("$stock asc")->limit(20)->get();

        return ['threshold' => $threshold, 'products' => $rows->map(fn ($p) => [
            'name' => $p->name, 'stock' => (int) $p->stock,
        ])->all()];
    }

    private function tool(string $name, string $description, array $properties, array $required): array
    {
        return ['type' => 'function', 'function' => [
            'name' => $name, 'description' => $description,
            'parameters' => ['type' => 'object', 'properties' => (object) $properties, 'required' => $required],
        ]];
    }
}
