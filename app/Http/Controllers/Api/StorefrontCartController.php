<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Inventory;
use App\Models\Location;
use App\Models\Product;
use App\Models\StockBatch;
use App\Support\StoreContext;
use Illuminate\Http\Request;

/** Public. The shopper is identified only by the X-Cart-Token header. */
class StorefrontCartController
{
    public function create(string $slug)
    {
        return StoreContext::run($slug, function () {
            [$cart, $token] = Cart::issue();

            return response()->json(['data' => ['token' => $token, 'expires_at' => $cart->expires_at]], 201);
        });
    }

    public function show(Request $request, string $slug)
    {
        return StoreContext::run($slug, fn (Business $b) => ['data' => $this->view($this->cart($request), $b)]);
    }

    /** Sets the quantity of one product (it does not add to what is already there). */
    public function addItem(Request $request, string $slug)
    {
        $data = $request->validate([
            'product_id' => 'required|integer',
            'quantity' => 'required|integer|min:1|max:100',
        ]);

        return StoreContext::run($slug, function (Business $business) use ($request, $data) {
            $cart = $this->openCart($request);
            $product = Product::find($data['product_id']);
            abort_unless($product, 404, 'Product not found.');
            abort_if($product->prescription_only, 422, 'This medicine needs a prescription. Buy it at the pharmacy.');

            $isNew = ! $cart->items()->where('product_id', $data['product_id'])->exists();
            abort_if($isNew && $cart->items()->count() >= 50, 422, 'A cart can hold up to 50 different products.');

            CartItem::updateOrCreate(
                ['cart_id' => $cart->id, 'product_id' => $data['product_id']],
                ['quantity' => $data['quantity']],
            );
            $cart->update(['expires_at' => now()->addDays(14)]);

            return ['data' => $this->view($cart, $business)];
        });
    }

    public function removeItem(Request $request, string $slug, int $productId)
    {
        return StoreContext::run($slug, function (Business $business) use ($request, $productId) {
            $cart = $this->openCart($request);
            $cart->items()->where('product_id', $productId)->delete();

            return ['data' => $this->view($cart, $business)];
        });
    }

    /** Live prices: the cart only remembers what and how many. Checkout charges these same prices. */
    private function view(Cart $cart, Business $business): array
    {
        $items = $cart->items()->get();
        $ids = $items->pluck('product_id');
        $products = Product::whereIn('id', $ids)->get(['id', 'name', 'selling_price'])->keyBy('id');

        $location = Location::orderBy('id')->first();
        $stock = $location
            ? Inventory::where('location_id', $location->id)->whereIn('product_id', $ids)->pluck('quantity', 'product_id')
            : collect();
        $expired = $location ? StockBatch::expiredUnits($ids, $location->id) : collect();

        $cents = 0;
        $lines = [];
        foreach ($items as $item) {
            $product = $products[$item->product_id] ?? null;
            if (! $product) {
                continue;
            }
            $line = (int) round($product->selling_price * 100) * $item->quantity;
            $cents += $line;
            $lines[] = [
                'product_id' => $product->id, 'name' => $product->name, 'unit_price' => $product->selling_price,
                'quantity' => $item->quantity, 'line_total' => number_format($line / 100, 2, '.', ''),
                'in_stock' => (int) ($stock[$item->product_id] ?? 0) - (int) ($expired[$item->product_id] ?? 0) >= $item->quantity,
            ];
        }

        return [
            'status' => $cart->status, 'items' => $lines,
            'subtotal' => number_format($cents / 100, 2, '.', ''), 'currency_code' => $business->currency_code,
        ];
    }

    private function cart(Request $request): Cart
    {
        return Cart::fromToken($request->header('X-Cart-Token')) ?? abort(404, 'Cart not found.');
    }

    private function openCart(Request $request): Cart
    {
        $cart = $this->cart($request);
        abort_unless($cart->status === 'open', 409, 'This cart has already been checked out.');

        return $cart;
    }
}
