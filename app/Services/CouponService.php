<?php
namespace App\Services;

use App\Models\Coupon;
use App\Models\CouponRedemption;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** All coupon rules live here. Money is handled in whole cents, like the order lines. */
class CouponService
{
    /** Check a code against a subtotal without using it. Returns [coupon, discountCents]. */
    public function preview(string $code, int $subtotalCents): array
    {
        $coupon = Coupon::where('code', Str::upper(trim($code)))->first();
        $this->fail(! $coupon || ! $coupon->active, 'This coupon is not valid.');
        $this->fail($coupon->starts_at && $coupon->starts_at->isFuture(), 'This coupon is not active yet.');
        $this->fail($coupon->expires_at && $coupon->expires_at->isPast(), 'This coupon has expired.');
        $this->fail($coupon->max_uses !== null && $coupon->used_count >= $coupon->max_uses, 'This coupon has been fully used.');
        $this->fail($subtotalCents < $this->cents($coupon->min_order),
            'Spend at least '.number_format((float) $coupon->min_order, 2).' to use this coupon.');

        $discount = $this->discountCents($coupon, $subtotalCents);
        $this->fail($discount <= 0, 'This coupon gives no discount on this order.');

        return [$coupon, $discount];
    }

    /** Use a coupon for an order. Call inside the order transaction. Returns [code, discountCents]. */
    public function redeem(string $code, int $subtotalCents, int $orderId): array
    {
        [$coupon, $discount] = $this->preview($code, $subtotalCents);

        // One conditional UPDATE: two orders racing for the last use cannot both win.
        $query = Coupon::whereKey($coupon->id);
        if ($coupon->max_uses !== null) {
            $query->whereColumn('used_count', '<', 'max_uses');
        }
        $this->fail(! $query->increment('used_count'), 'This coupon has been fully used.');

        CouponRedemption::create([
            'coupon_id' => $coupon->id, 'order_id' => $orderId,
            'amount' => number_format($discount / 100, 2, '.', ''),
        ]);

        return [$coupon->code, $discount];
    }

    /** Give the use back when an order is cancelled. Safe to call twice. */
    public function release(int $orderId): void
    {
        $redemption = CouponRedemption::where('order_id', $orderId)->whereNull('released_at')->first();
        if (! $redemption) {
            return;
        }
        if (CouponRedemption::whereKey($redemption->id)->whereNull('released_at')->update(['released_at' => now()])) {
            Coupon::whereKey($redemption->coupon_id)->where('used_count', '>', 0)->decrement('used_count');
        }
    }

    public function discountCents(Coupon $coupon, int $subtotalCents): int
    {
        $value = $this->cents($coupon->value);
        $discount = $coupon->type === 'percent'
            ? intdiv($subtotalCents * $value, 10000)      // value 12.50 (%) => 1250 basis points
            : $value;

        return max(0, min($discount, $subtotalCents));   // never more than the order is worth
    }

    private function cents(mixed $money): int
    {
        return (int) round(((float) $money) * 100);
    }

    private function fail(bool $condition, string $message): void
    {
        if ($condition) {
            throw ValidationException::withMessages(['coupon_code' => $message]);
        }
    }
}
