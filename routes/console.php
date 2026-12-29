<?php
use App\Models\Business;
use App\Models\SubscriptionInvoice;
use App\Services\SubscriptionService;
use App\Support\Tenant;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('billing:run', function (SubscriptionService $service) {
    foreach (Business::lazyById() as $business) {
        Tenant::set($business->id);
        try {
            $service->bill($business);
        } finally {
            Tenant::forget();
        }
    }
})->purpose('Raise invoices for finished billing periods');

// For manual paybill payments, after you have confirmed the money arrived.
Artisan::command('billing:paid {number} {reference}', function (string $number, string $reference) {
    $done = SubscriptionInvoice::withoutGlobalScope('business')->where('number', $number)->whereNull('paid_at')
        ->update(['paid_at' => now(), 'reference' => $reference]);
    $this->info($done ? 'Marked as paid.' : 'No unpaid invoice with that number.');
})->purpose('Record a subscription payment');

Schedule::command('billing:run')->daily();

Schedule::command('storehub:expire-storefront-orders')->everyTenMinutes();
