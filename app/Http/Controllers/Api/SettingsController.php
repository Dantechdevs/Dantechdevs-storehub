<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Support\Audit;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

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
            'phone' => ['sometimes', 'nullable', 'max:30', 'regex:/^\+?[0-9 ()-]{7,30}$/'],
            'email' => 'sometimes|nullable|email|max:255',
            'address' => 'sometimes|nullable|string|max:255',
            'timezone' => 'sometimes|required|timezone',
            'description' => 'sometimes|nullable|string|max:2000',
            'logo_url' => 'sometimes|nullable|url|max:2048',
            'latitude' => 'sometimes|nullable|numeric|between:-90,90|required_with:longitude',
            'longitude' => 'sometimes|nullable|numeric|between:-180,180|required_with:latitude',
            'settings' => 'sometimes|array',
            'settings.brand_colour' => ['nullable', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'settings.whatsapp' => ['nullable', 'regex:/^\+?[0-9 ]{9,15}$/'],
            'settings.instagram' => 'nullable|url:https|max:255',
            'settings.facebook' => 'nullable|url:https|max:255',
            'settings.hours' => 'nullable|array:mon,tue,wed,thu,fri,sat,sun',
            'settings.hours.*.closed' => 'required|boolean',
            'settings.hours.*.open' => 'nullable|date_format:H:i',
            'settings.hours.*.close' => 'nullable|date_format:H:i',
        ]);

        $business = Business::findOrFail(Tenant::id());
        $changed = array_keys($data);
        if (isset($data['settings'])) {
            // Merge, so saving one setting never wipes the others.
            $data['settings'] = array_merge($business->settings ?? [], $data['settings']);
        }
        $business->update($data);
        if ($data !== []) {
            Audit::log('settings.update', 'business', $business->id, ['fields' => $changed]);   // names only
        }

        return ['data' => $this->payload($business->fresh())];
    }

    public function logo(Request $request)
    {
        // SVG is left out on purpose: it can carry scripts.
        $request->validate(['logo' => 'required|file|mimes:png,jpg,jpeg,webp|max:1024']);

        $business = Business::findOrFail(Tenant::id());
        $folder = "logos/{$business->id}";
        $path = $request->file('logo')->store($folder, 'public');
        abort_if($path === false, 500, 'The logo could not be saved.');

        $old = Storage::disk('public')->files($folder);
        Storage::disk('public')->delete(array_values(array_diff($old, [$path])));
        $business->update(['logo_url' => Storage::disk('public')->url($path)]);
        Audit::log('settings.logo', 'business', $business->id);

        return ['data' => $this->payload($business->fresh())];
    }

    private function payload(Business $b): array
    {
        return [
            'name' => $b->name, 'slug' => $b->slug, 'status' => $b->status,
            'country_code' => $b->country_code, 'currency_code' => $b->currency_code,
            'phone' => $b->phone, 'email' => $b->email, 'address' => $b->address,
            'timezone' => $b->timezone, 'description' => $b->description, 'logo_url' => $b->logo_url, 'latitude' => $b->latitude, 'longitude' => $b->longitude,
            'settings' => (object) ($b->settings ?? []),
        ];
    }
}
