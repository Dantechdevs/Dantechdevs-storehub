<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Support\Audit;
use App\Support\Tenant;
use Illuminate\Http\Request;

class SettingsController
{
    public function show()
    {
        return ['data' => $this->payload(Business::findOrFail(Tenant::id()))];
    }

    public function update(Request $request)
    {
        // Country, currency, slug and status are deliberately not editable here:
        // changing them would change how existing orders and invoices are read.
        $data = $request->validate([
            'name' => 'sometimes|required|string|max:120',
            'phone' => 'sometimes|nullable|string|max:30',
            'email' => 'sometimes|nullable|email|max:255',
            'address' => 'sometimes|nullable|string|max:255',
            'timezone' => 'sometimes|required|timezone',
            'description' => 'sometimes|nullable|string|max:2000',
            'logo_url' => 'sometimes|nullable|url|max:2048',
        ]);

        $business = Business::findOrFail(Tenant::id());
        $business->update($data);
        if ($data !== []) {
            Audit::log('settings.update', 'business', $business->id, ['fields' => array_keys($data)]);   // names only
        }

        return ['data' => $this->payload($business->fresh())];
    }

    private function payload(Business $b): array
    {
        return [
            'name' => $b->name, 'slug' => $b->slug, 'status' => $b->status,
            'country_code' => $b->country_code, 'currency_code' => $b->currency_code,
            'phone' => $b->phone, 'email' => $b->email, 'address' => $b->address,
            'timezone' => $b->timezone, 'description' => $b->description, 'logo_url' => $b->logo_url,
        ];
    }
}
