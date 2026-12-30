<?php
namespace App\Http\Controllers\Api;

use App\Support\Permissions;
use App\Models\Business;
use App\Models\Order;
use App\Models\OrderItem;
use App\Services\InvoiceSales;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController
{
    public function summary(Request $request)
    {
        Permissions::authorize($request, 'reports.view');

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

        // Invoices are dated by the shop's day.
        $day = now($tz)->toDateString();
        $invoicedToday = InvoiceSales::between($day, $day);
        $invoiced = InvoiceSales::between(now($tz)->startOfMonth()->toDateString(), $day);
        $invoiceProfit = 0;
        foreach (InvoiceSales::lines(now($tz)->startOfMonth()->toDateString(), $day) as $line) {
            if ($line->cost_price !== null) {
                $share = $line->subtotal > 0 ? $line->discount_total * $line->line_total / $line->subtotal : 0;
                $invoiceProfit += $line->line_total - $share - $line->cost_price * $line->quantity;
            }
        }

        return ['data' => [
            'currency_code' => Business::findOrFail(Tenant::id())->currency_code,
            'today_sales' => $this->money($counted()->where('created_at', '>=', $today)->sum('total') + $invoicedToday->sum('total')),
            'orders_today' => $counted()->where('created_at', '>=', $today)->count(),
            'month_sales' => $this->money($counted()->where('created_at', '>=', $month)->sum('total') + (clone $invoiced)->sum('total')),
            'month_discounts' => $this->money($counted()->where('created_at', '>=', $month)->sum('discount_total') + (clone $invoiced)->sum('discount')),
            'month_gross_profit' => $this->money((clone $profit)->sum(DB::raw($lineProfit)) + $invoiceProfit),
            // Lines sold before costs were saved; their profit is not included above.
            'items_without_cost' => OrderItem::whereNull('cost_price')->count(),
        ]];
    }

    private function money(mixed $value): string
    {
        return number_format((float) $value, 2, '.', '');
    }
}
