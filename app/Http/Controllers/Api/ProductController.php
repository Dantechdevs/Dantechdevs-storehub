<?php
namespace App\Http\Controllers\Api;

use App\Support\Permissions;
use App\Models\Product;
use App\Services\VariantService;
use Illuminate\Support\Facades\DB;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** IDs are looked up here, not by route binding, so the tenant is already set. */
class ProductController
{
    public function index(Request $request)
    {
        $page = Product::latest('id')->paginate(min(100, max(1, $request->integer('per_page', 20))));
        if (! Permissions::allows($request, 'costs.view')) {
            $page->getCollection()->each->makeHidden('cost_price');
        }

        return $page;
    }

    public function show(Request $request, int $id)
    {
        $product = Product::findOrFail($id);
        if (! Permissions::allows($request, 'costs.view')) {
            $product->makeHidden('cost_price');
        }

        return ['data' => $product];
    }

    public function store(Request $request)
    {
        $this->authorizeWrite($request);
        $product = Product::create($this->validated($request));

        return response()->json(['data' => $product->refresh()], 201);
    }

    public function update(Request $request, int $id, VariantService $variants)
    {
        $this->authorizeWrite($request);
        $product = Product::findOrFail($id);
        $data = $this->validated($request, $product);
        $inFamily = $product->base_name !== null;
        $rename = $inFamily && isset($data['name']) && $data['name'] !== $product->name ? $data['name'] : null;
        if ($inFamily) {
            unset($data['name']);
        }

        DB::transaction(function () use ($request, $product, $data, $rename, $variants) {
            $product->update($data);
            if ($rename !== null) {
                $variants->rename($product, $rename);
            }
            if ($product->base_name !== null && $request->boolean('apply_price_to_all')) {
                foreach ($variants->family(Product::findOrFail($product->variant_of ?? $product->id)) as $member) {
                    $member->update($product->only(['selling_price', 'compare_at_price', 'cost_price']));
                }
            }
        });

        return ['data' => $product->refresh()];
    }

    public function storeVariants(Request $request, int $id, VariantService $variants)
    {
        $this->authorizeWrite($request);
        $data = $request->validate([
            'sizes' => 'required_without:colours|array|max:20',
            'sizes.*' => 'required|string|max:30|distinct:ignore_case',
            'colours' => 'required_without:sizes|array|max:20',
            'colours.*' => 'required|string|max:30|distinct:ignore_case',
        ]);
        $sizes = $data['sizes'] ?? [];
        $colours = $data['colours'] ?? [];
        abort_if(max(1, count($sizes)) * max(1, count($colours)) > 60, 422, 'Add up to 60 combinations at a time.');

        return response()->json(['data' => ['added' => $variants->add(Product::findOrFail($id), $sizes, $colours)]], 201);
    }

    public function destroy(Request $request, int $id)
    {
        $this->authorizeWrite($request);
        Product::findOrFail($id)->delete();

        return response()->noContent();
    }

    private function authorizeWrite(Request $request): void
    {
        Permissions::authorize($request, 'catalog.manage');
    }

    private function validated(Request $request, ?Product $product = null): array
    {
        $need = $product ? 'sometimes' : 'required';

        $price = $request->input('selling_price', $product?->selling_price);

        return $request->validate([
            'compare_at_price' => ['nullable', 'numeric', 'max:999999999', function ($attribute, $value, $fail) use ($price) {
                if ((float) $value <= (float) $price) {
                    $fail('The old price must be higher than the selling price.');
                }
            }],
            'name' => [$need, 'string', 'max:150'],
            'sku' => [$need, 'string', 'max:64',
                Rule::unique('products')->where('business_id', Tenant::id())->ignore($product?->id)],
            'selling_price' => [$need, 'numeric', 'min:0', 'max:999999999'],
            'cost_price' => ['sometimes', 'numeric', 'min:0', 'max:999999999'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category_id' => ['nullable', 'integer',
                Rule::exists('categories', 'id')->where('business_id', Tenant::id())],
        ]);
    }
}
