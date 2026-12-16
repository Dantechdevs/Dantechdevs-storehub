<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\Order;
use App\Models\OrderItem;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController
{
    public function summary(Request $request)
    {
        abort_unless(in_array($request->attributes->get('role'), ['owner', 'manager']), 403);

        // Days and months follow the shop's own time zone, not UTC.
        $tz = \App\Models\Business::findOrFail(\App\Support\Tenant::id())->timezone ?: 'Africa/Nairobi';
        $today = now($tz)->startOfDay()->utc();
        $month = now($tz)->startOfMonth()->utc();
        $counted = fn () => Order::where('status', '!=', 'cancelled');

        $profit = OrderItem::join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.status', '!=', 'cancelled')
            ->where('orders.created_at', '>=', $month)
            ->whereNotNull('order_items.cost_price');

        // Each line carries its share of the order's coupon discount, so profit is what was really earned.
        $lineProfit = '(order_items.unit_price - order_items.cost_price) * order_items.quantity'
            .' - COALESCE(orders.discount_total * order_items.line_total / NULLIF(orders.subtotal, 0), 0)';

        return ['data' => [
            'currency_code' => Business::findOrFail(Tenant::id())->currency_code,
            'today_sales' => $this->money($counted()->where('created_at', '>=', $today)->sum('total')),
            'orders_today' => $counted()->where('created_at', '>=', $today)->count(),
            'month_sales' => $this->money($counted()->where('created_at', '>=', $month)->sum('total')),
            'month_discounts' => $this->money($counted()->where('created_at', '>=', $month)->sum('discount_total')),
            'month_gross_profit' => $this->money((clone $profit)->sum(DB::raw($lineProfit))),
            // Lines sold before costs were saved; their profit is not included above.
            'items_without_cost' => OrderItem::whereNull('cost_price')->count(),
        ]];
    }

    private function money(mixed $value): string
    {
        return number_format((float) $value, 2, '.', '');
    }
}
