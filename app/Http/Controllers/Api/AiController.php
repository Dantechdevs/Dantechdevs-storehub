<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\Product;
use App\Services\AiService;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AiController
{
    public function chat(Request $request, AiService $ai)
    {
        $data = $request->validate([
            'message' => 'required|string|max:2000',
            'history' => 'nullable|array|max:10',
            'history.*.role' => ['required', Rule::in(['user', 'assistant'])],
            'history.*.content' => 'required|string|max:2000',
        ]);

        return ['data' => $ai->chat($data['message'], $data['history'] ?? [], $request->user()->id)];
    }

    public function productDescription(Request $request, AiService $ai)
    {
        $data = $request->validate([
            'name' => 'required|string|max:150',
            'details' => 'nullable|string|max:1000',
            'tone' => ['nullable', Rule::in(['friendly', 'professional', 'playful'])],
        ]);
        $prompt = 'Product: '.$data['name'].($data['details'] ?? '' ? "\nDetails: ".$data['details'] : '');

        return ['data' => $ai->write('product_description',
            'You write product descriptions for an online shop in Kenya. 2 to 4 short sentences, '.($data['tone'] ?? 'friendly').' tone.',
            $prompt, $request->user()->id)];
    }

    public function marketingCopy(Request $request, AiService $ai)
    {
        $data = $request->validate([
            'goal' => 'required|string|max:500',
            'channel' => ['required', Rule::in(['sms', 'whatsapp', 'social', 'email'])],
            'product_id' => ['nullable', 'integer', Rule::exists('products', 'id')->where('business_id', Tenant::id())],
        ]);

        $prompt = 'Goal: '.$data['goal'];
        if (! empty($data['product_id'])) {
            $p = Product::findOrFail($data['product_id']);
            $prompt .= "\nProduct: {$p->name}, price ".Business::findOrFail(Tenant::id())->currency_code.' '.$p->selling_price;
        }
        $limit = $data['channel'] === 'sms' ? ' Keep it under 160 characters.' : '';

        return ['data' => $ai->write('marketing_copy',
            "You write {$data['channel']} marketing messages for a small shop in Kenya. Clear, warm, one call to action.".$limit,
            $prompt, $request->user()->id)];
    }

    public function usage(AiService $ai)
    {
        return ['data' => $ai->usage()];
    }
}
