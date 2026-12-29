<?php
namespace App\Console\Commands;

use App\Models\Business;
use App\Models\PaymentAccount;
use App\Support\Tenant;
use Illuminate\Console\Command;

class UseEnvMpesa extends Command
{
    protected $signature = 'storehub:use-env-mpesa {slug}';
    protected $description = 'Give one shop the sandbox M-Pesa details from .env (local testing only)';

    public function handle(): int
    {
        if (app()->isProduction() || config('mpesa.env') !== 'sandbox') {
            $this->error('This is for local sandbox testing only.');

            return self::FAILURE;
        }
        $business = Business::where('slug', $this->argument('slug'))->first();
        if (! $business || ! config('mpesa.key') || ! config('mpesa.secret') || ! config('mpesa.passkey')) {
            $this->error('Check the shop slug and the MPESA_ values in .env.');

            return self::FAILURE;
        }

        Tenant::set($business->id);
        try {
            PaymentAccount::where('status', '!=', 'disabled')->update(['status' => 'disabled']);
            PaymentAccount::create(['account_type' => 'paybill', 'shortcode' => config('mpesa.shortcode'),
                'consumer_key' => config('mpesa.key'), 'consumer_secret' => config('mpesa.secret'),
                'passkey' => config('mpesa.passkey'), 'environment' => 'sandbox',
                'status' => 'verified', 'verified_at' => now()]);
        } finally {
            Tenant::forget();
        }
        $this->info("Sandbox M-Pesa is on for {$business->slug}.");

        return self::SUCCESS;
    }
}
