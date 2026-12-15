<?php
namespace App\Console\Commands;

use App\Models\Business;
use App\Models\Customer;
use App\Models\Location;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\OrderService;
use App\Services\StockService;
use App\Support\Tenant;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SeedDemoData extends Command
{
    protected $signature = 'storehub:demo {email=owner@demo.test} {password=Demo@12345678}';
    protected $description = 'Create a demo business owner with products, stock, customers and orders (local use only)';

    public function handle(StockService $stock, OrderService $orders): int
    {
        if (app()->isProduction()) {
            $this->error('Demo data is for local development only.');
            return self::FAILURE;
        }
        $email = $this->argument('email');
        if (User::where('email', $email)->exists()) {
            $this->error("$email already exists. Pass another email: php artisan storehub:demo other@demo.test");
            return self::FAILURE;
        }

        DB::transaction(function () use ($email, $stock, $orders) {
            $owner = User::create(['name' => 'Jane Wanjiku', 'email' => $email, 'password' => $this->argument('password')]);
            $business = Business::create([
                'name' => 'Fashion Hub', 'slug' => 'fashion-hub-'.Str::lower(Str::random(6)),
                'country_code' => 'KE', 'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
            ]);
            $owner->businesses()->attach($business, ['role' => 'owner']);

            Tenant::set($business->id);
            try {
                $location = Location::create(['name' => 'Main shop']);

                $products = collect([
                    ['Ladies Fashion Dress', 'DRS-001', 2200, 3500], ['Fashion Sneakers', 'SNK-001', 2400, 3800],
                    ['Handbag Deluxe', 'BAG-001', 1700, 2800], ["Men's T-Shirt", 'TSH-001', 500, 900],
                    ['Blue Jeans', 'JNS-001', 1100, 1800], ['Leather Belt', 'BLT-001', 400, 750],
                    ['Sunglasses', 'SUN-001', 600, 1200], ['Wrist Watch', 'WCH-001', 1500, 2600],
                ])->map(function ($p, $i) use ($stock, $location, $owner) {
                    $product = Product::create(['name' => $p[0], 'sku' => $p[1], 'cost_price' => $p[2], 'selling_price' => $p[3]]);
                    // Jeans end up low on stock so the low-stock card has something to show.
                    $stock->move($location->id, $product->id, $p[1] === 'JNS-001' ? 30 : 200, 'receipt', $owner->id, 'Opening stock');
                    DB::table('inventories')->where('product_id', $product->id)->update(['reorder_level' => 10]);

                    return $product;
                });

                $customers = collect(['Mary Wanjiku', 'John Kamau', 'Peter Otieno', 'Grace Akinyi', 'David Mwangi', 'Betty Achieng',
                    'Samuel Kiptoo', 'Faith Njeri'])->map(fn ($name, $i) => Customer::create([
                        'name' => $name, 'phone' => '07'.str_pad((string) random_int(10000000, 99999999), 8, '0', STR_PAD_LEFT),
                        'email' => Str::slug($name, '.').'@demo.test',
                    ]));

                foreach (range(1, 28) as $n) {
                    $lines = $products->random(random_int(1, 3))->map(fn ($p) => ['product_id' => $p->id, 'quantity' => random_int(1, 3)])->values()->all();
                    $order = $orders->create([
                        'location_id' => $location->id, 'customer_id' => $customers->random()->id, 'items' => $lines,
                    ], (string) Str::uuid(), $owner->id);

                    $when = now()->subDays(random_int(0, 27))->subMinutes(random_int(0, 600));
                    $fate = random_int(1, 10);
                    if ($fate <= 6) {
                        $update = ['status' => 'completed', 'payment_status' => 'paid'];   // most orders are paid
                    } elseif ($fate <= 8) {
                        $update = [];                                                       // pending, unpaid
                    } else {
                        $orders->changeStatus($order->id, 'cancelled', $owner->id);         // cancelled, stock returned
                        $update = [];
                    }
                    Order::whereKey($order->id)->update($update + ['created_at' => $when, 'updated_at' => $when]);
                }
            } finally {
                Tenant::forget();
            }
        });

        $this->info('Demo business "Fashion Hub" created: 8 products, 8 customers, 28 orders.');
        $this->line("Login: $email  /  ".$this->argument('password'));

        return self::SUCCESS;
    }
}
