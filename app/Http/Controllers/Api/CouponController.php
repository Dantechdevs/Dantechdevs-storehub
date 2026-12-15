<?php
namespace App\Http\Controllers\Api;

use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Services\CouponService;
use App\Support\Audit;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CouponController
{
    public function index()
    {
        return Coupon::latest('id')->paginate(20);
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);
        $coupon = Coupon::create($data);
        Audit::log('coupon.create', 'coupon', $coupon->id, ['code' => $coupon->code]);

        return response()->json(['data' => $coupon], 201);
    }

    public function update(Request $request, int $id)
    {
        $coupon = Coupon::findOrFail($id);
        $data = $this->validated($request, $coupon);
        $coupon->update($data);
        Audit::log('coupon.update', 'coupon', $coupon->id, ['code' => $coupon->code, 'fields' => array_keys($data)]);

        return ['data' => $coupon->fresh()];
    }

    public function destroy(int $id)
    {
        $coupon = Coupon::findOrFail($id);
        abort_if(CouponRedemption::where('coupon_id', $id)->exists(), 409,
            'This coupon has been used. Switch it off instead of deleting it.');
        $coupon->delete();
        Audit::log('coupon.delete', 'coupon', $id, ['code' => $coupon->code]);

        return response()->noContent();
    }

    /** Read-only preview for the till: does not use the coupon. */
    public function check(Request $request, CouponService $coupons)
    {
        $data = $request->validate(['code' => 'required|string|max:40', 'subtotal' => 'required|numeric|min:0']);
        [$coupon, $discount] = $coupons->preview($data['code'], (int) round($data['subtotal'] * 100));
        $subtotal = (int) round($data['subtotal'] * 100);

        return ['data' => [
            'code' => $coupon->code,
            'discount' => number_format($discount / 100, 2, '.', ''),
            'total' => number_format(($subtotal - $discount) / 100, 2, '.', ''),
        ]];
    }

    private function validated(Request $request, ?Coupon $existing = null): array
    {
        if ($request->has('code')) {
            $request->merge(['code' => strtoupper(trim((string) $request->input('code')))]);
        }
        $sometimes = $existing ? 'sometimes|' : '';
        $type = $request->input('type', $existing?->type);

        return $request->validate([
            'code' => [$existing ? 'sometimes' : 'required', 'regex:/^[A-Z0-9_-]{3,40}$/',
                Rule::unique('coupons')->where('business_id', Tenant::id())->ignore($existing?->id)],
            'type' => [$existing ? 'sometimes' : 'required', Rule::in(['percent', 'fixed'])],
            'value' => [$existing ? 'sometimes' : 'required', 'numeric', 'gt:0', $type === 'percent' ? 'max:100' : 'max:10000000'],
            'min_order' => $sometimes.'nullable|numeric|min:0',
            'max_uses' => 'sometimes|nullable|integer|min:1',
            'starts_at' => 'sometimes|nullable|date',
            'expires_at' => 'sometimes|nullable|date|after:starts_at',
            'active' => 'sometimes|boolean',
        ]) + ($request->has('min_order') && $request->input('min_order') === null ? ['min_order' => 0] : []);
    }
}
