<?php
namespace App\Http\Controllers\Api;

use App\Support\Permissions;
use App\Models\Business;
use App\Models\OrderItem;
use App\Services\InvoiceSales;
use App\Support\Tenant;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;

class ReportAnalysisController
{
    private string $tz = 'Africa/Nairobi';

    public function __invoke(Request $request)
    {
        Permissions::authorize($request, 'reports.view');
        $input = $request->validate([
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
        ]);
        $this->tz = Business::findOrFail(Tenant::id())->timezone ?: 'Africa/Nairobi';
        $from = CarbonImmutable::parse($input['from'], $this->tz);
        $to = CarbonImmutable::parse($input['to'], $this->tz);
        $days = (int) $from->diffInDays($to) + 1;
        abort_if($days > 366, 422, 'Choose a period of one year or less.');

        [$totals, $daily, $products] = $this->period($from, $days);
        [$previous] = $this->period($from->subDays($days), $days);

        return ['data' => [
            'currency_code' => Business::findOrFail(Tenant::id())->currency_code,
            'totals' => $totals,
            'previous' => $previous,
            'daily' => $daily,
            'products' => $products,
            'owed' => InvoiceSales::owed(now($this->tz)->toDateString()),
        ]];
    }

    private function period(CarbonImmutable $from, int $days): array
    {
        $blank = ['sales' => 0, 'cost' => 0, 'profit' => 0, 'discounts' => 0, 'uncosted_sales' => 0];
        $totals = $blank;
        $daily = [];
        for ($i = 0; $i < $days; $i++) {
            $daily[$from->addDays($i)->format('Y-m-d')] = ['sales' => 0, 'profit' => 0];
        }
        $products = [];

        $lines = OrderItem::join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.status', '!=', 'cancelled')
            ->where('orders.created_at', '>=', $from->utc())
            ->where('orders.created_at', '<', $from->addDays($days)->utc())
            ->select('order_items.product_id', 'order_items.name', 'order_items.quantity',
                'order_items.line_total', 'order_items.cost_price', 'orders.created_at',
                'orders.subtotal', 'orders.discount_total')
            ->toBase()->cursor();

        $invoiceLines = InvoiceSales::lines($from->format('Y-m-d'), $from->addDays($days - 1)->format('Y-m-d'));
        $all = (function () use ($lines, $invoiceLines) {
            foreach ($lines as $line) {
                $line->day = CarbonImmutable::parse($line->created_at, 'UTC')->setTimezone($this->tz)->format('Y-m-d');
                yield $line;
            }
            yield from $invoiceLines;
        })();

        foreach ($all as $line) {
            // Each line carries its share of the order's coupon discount.
            $discount = $line->subtotal > 0 ? $line->discount_total * $line->line_total / $line->subtotal : 0;
            $sales = $line->line_total - $discount;
            $known = $line->cost_price !== null;
            $cost = $known ? $line->cost_price * $line->quantity : 0;
            $profit = $known ? $sales - $cost : 0;
            $day = $line->day;

            $totals['sales'] += $sales;
            $totals['cost'] += $cost;
            $totals['profit'] += $profit;
            $totals['discounts'] += $discount;
            $totals['uncosted_sales'] += $known ? 0 : $sales;
            $daily[$day]['sales'] += $sales;
            $daily[$day]['profit'] += $profit;

            // Services have no product id, so they are told apart by name.
            $item = $line->product_id ?? 'service:'.$line->name;
            $p = $products[$item] ?? ['name' => $line->name, 'quantity' => 0, 'sales' => 0, 'profit' => 0, 'uncosted' => false];
            $p['quantity'] += $line->quantity;
            $p['sales'] += $sales;
            $p['profit'] += $profit;
            $p['uncosted'] = $p['uncosted'] || ! $known;
            $products[$item] = $p;
        }

        $round = fn (array $row) => array_map(fn ($v) => is_float($v) ? round($v, 2) : $v, $row);

        return [
            $round($totals),
            array_map(fn ($date, $row) => ['date' => $date] + $round($row), array_keys($daily), $daily),
            array_values(array_map($round, $products)),
        ];
    }
}
