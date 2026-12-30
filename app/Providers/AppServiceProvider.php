<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Billing numbers saved by the Super Admin replace the ones in config/billing.php.
        try {
            foreach (\Illuminate\Support\Facades\DB::table('platform_settings')->pluck('value', 'key') as $key => $value) {
                config(["billing.$key" => (int) $value]);
            }
        } catch (\Illuminate\Database\QueryException) {
            // The table does not exist until migrations have run.
        }

        //
    }
}
