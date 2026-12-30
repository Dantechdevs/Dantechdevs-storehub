<?php
namespace App\Services;

use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** A "family" is a first product plus the others that point to it through variant_of. */
class VariantService
{
    /** Creates the missing size and colour combinations. @return int how many were added */
    public function add(Product $product, array $sizes, array $colours): int
    {
        return DB::transaction(function () use ($product, $sizes, $colours) {
            $root = Product::lockForUpdate()->findOrFail($product->variant_of ?? $product->id);
            $family = $this->family($root);
            $key = fn (?string $size, ?string $colour) => mb_strtolower($size.'|'.$colour);
            $have = $family->map(fn ($p) => $key($p->size, $p->colour))->flip();
            $base = $root->base_name ?? $root->name;

            $wanted = [];
            foreach ($sizes ?: [null] as $size) {
                foreach ($colours ?: [null] as $colour) {
                    if (($size !== null || $colour !== null) && ! $have->has($key($size, $colour))) {
                        $wanted[$key($size, $colour)] = [$size, $colour];
                    }
                }
            }
            $wanted = array_values($wanted);

            if (! $wanted) {
                throw ValidationException::withMessages(['sizes' => 'Those sizes and colours already exist.']);
            }

            $added = count($wanted);
            // The first time, the product itself becomes the first combination and keeps its stock.
            if ($root->size === null && $root->colour === null) {
                [$size, $colour] = array_shift($wanted);
                $root->update(['base_name' => $base, 'size' => $size, 'colour' => $colour, 'name' => $this->name($base, $size, $colour)]);
            }

            foreach ($wanted as [$size, $colour]) {
                Product::create([
                    ...$root->only(['category_id', 'description', 'cost_price', 'selling_price', 'compare_at_price']),
                    'variant_of' => $root->id, 'base_name' => $base, 'size' => $size, 'colour' => $colour,
                    'name' => $this->name($base, $size, $colour), 'sku' => $this->sku($root->sku, $size, $colour),
                ]);
            }

            return $added;
        });
    }

    /** A new name typed on any member renames the whole family. */
    public function rename(Product $product, string $typed): void
    {
        $suffix = ' - '.$this->label($product->size, $product->colour);
        $base = Str::endsWith($typed, $suffix) ? Str::beforeLast($typed, $suffix) : $typed;

        foreach ($this->family(Product::findOrFail($product->variant_of ?? $product->id)) as $member) {
            $member->update(['base_name' => $base, 'name' => $this->name($base, $member->size, $member->colour)]);
        }
    }

    public function family(Product $root)
    {
        return Product::where('id', $root->id)->orWhere(fn ($q) => $q->where('variant_of', $root->id)
            ->where('business_id', $root->business_id))->orderBy('id')->get();
    }

    private function label(?string $size, ?string $colour): string
    {
        return implode(' / ', array_filter([$size, $colour], fn ($v) => $v !== null));
    }

    private function name(string $base, ?string $size, ?string $colour): string
    {
        return $base.' - '.$this->label($size, $colour);
    }

    private function sku(string $root, ?string $size, ?string $colour): string
    {
        $suffix = collect([$size, $colour])->filter(fn ($v) => $v !== null)
            ->map(fn ($v) => Str::upper(Str::slug($v)) ?: 'X')->implode('-');
        $sku = Str::limit($root, 63 - strlen($suffix), '').'-'.$suffix;

        for ($n = 2, $try = $sku; Product::where('sku', $try)->exists(); $n++) {
            $try = Str::limit($sku, 60, '').'-'.$n;
        }

        return $try;
    }
}
