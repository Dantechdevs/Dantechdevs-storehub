<?php
namespace App\Console\Commands;

use App\Models\Business;
use App\Models\Category;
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
    protected $signature = 'storehub:demo {email=owner@demo.test} {password=Demo@12345678}
        {--type=fashion : A shop type from config/shop_types.php}
        {--others : One demo shop for every type except fashion, each as <type>@demo.test}';
    protected $description = 'Create a demo business owner with products, stock, customers and orders (local use only)';

    /** Shop name, then products as [name, sku, cost, price, category]. */
    private const SHOPS = [
        'fashion' => ['Fashion Hub', [
            ['Ladies Fashion Dress', 'DRS-001', 2200, 3500, 'Clothing'], ['Fashion Sneakers', 'SNK-001', 2400, 3800, 'Shoes'],
            ['Handbag Deluxe', 'BAG-001', 1700, 2800, 'Bags'], ["Men's T-Shirt", 'TSH-001', 500, 900, 'Clothing'],
            ['Blue Jeans', 'JNS-001', 1100, 1800, 'Clothing'], ['Leather Belt', 'BLT-001', 400, 750, 'Accessories'],
            ['Sunglasses', 'SUN-001', 600, 1200, 'Accessories'], ['Wrist Watch', 'WCH-001', 1500, 2600, 'Accessories'],
        ]],
        'electronics' => ['Tech Point', [
            ['Smartphone 128GB', 'PHN-001', 14500, 18500, 'Phones'], ['Feature Phone', 'PHN-002', 1400, 2000, 'Phones'],
            ['Laptop 14 inch', 'LAP-001', 38000, 47000, 'Laptops'], ['Wireless Earbuds', 'AUD-001', 1200, 2200, 'Audio'],
            ['Bluetooth Speaker', 'AUD-002', 1800, 3000, 'Audio'], ['Smart TV 43 inch', 'TV-001', 24000, 31000, 'TVs'],
            ['Phone Charger', 'ACC-001', 250, 600, 'Accessories'], ['Power Bank', 'ACC-002', 900, 1700, 'Accessories'],
        ]],
        'groceries' => ['Fresh Basket', [
            ['Sukuma Wiki Bunch', 'VEG-001', 15, 30, 'Vegetables'], ['Tomatoes 1kg', 'VEG-002', 70, 110, 'Vegetables'],
            ['Bananas 1kg', 'FRT-001', 80, 130, 'Fruits'], ['Fresh Milk 500ml', 'DRY-001', 50, 65, 'Dairy'],
            ['Maize Flour 2kg', 'GRN-001', 150, 185, 'Grains and flour'], ['Rice 1kg', 'GRN-002', 140, 190, 'Grains and flour'],
            ['Soda 500ml', 'DRK-001', 45, 70, 'Drinks'], ['Bar Soap', 'HSE-001', 120, 170, 'Household'],
        ]],
        'agri' => ['Green Farm Supplies', [
            ['Maize Seed 2kg', 'SED-001', 450, 600, 'Seeds'], ['Kale Seed 50g', 'SED-002', 120, 200, 'Seeds'],
            ['DAP Fertiliser 50kg', 'FRZ-001', 5800, 6500, 'Fertiliser'], ['CAN Fertiliser 50kg', 'FRZ-002', 3900, 4500, 'Fertiliser'],
            ['Dairy Meal 70kg', 'FED-001', 2700, 3200, 'Animal feed'], ['Jembe', 'TLS-001', 450, 700, 'Farm tools'],
            ['Knapsack Sprayer 16L', 'TLS-002', 2100, 2900, 'Farm tools'], ['Dry Beans 90kg', 'PRD-001', 9000, 11000, 'Produce'],
        ]],
        'beauty' => ['Glow Beauty', [
            ['Body Lotion 400ml', 'SKN-001', 320, 500, 'Skincare'], ['Sunscreen 50ml', 'SKN-002', 700, 1100, 'Skincare'],
            ['Shampoo 500ml', 'HAR-001', 350, 550, 'Hair care'], ['Hair Braids Pack', 'HAR-002', 150, 280, 'Hair care'],
            ['Matte Lipstick', 'MKP-001', 300, 600, 'Makeup'], ['Face Powder', 'MKP-002', 550, 900, 'Makeup'],
            ['Perfume 50ml', 'FRG-001', 900, 1700, 'Fragrance'], ['Nail Polish', 'NAL-001', 100, 250, 'Nails'],
        ]],
        'hardware' => ['BuildMart Hardware', [
            ['Claw Hammer', 'TOL-001', 350, 550, 'Tools'], ['Tape Measure 5m', 'TOL-002', 180, 350, 'Tools'],
            ['Emulsion Paint 4L', 'PNT-001', 1300, 1800, 'Paint'], ['PVC Pipe 1 inch', 'PLB-001', 280, 420, 'Plumbing'],
            ['LED Bulb 9W', 'ELC-001', 90, 180, 'Electrical'], ['Cable 2.5mm Roll', 'ELC-002', 4200, 5400, 'Electrical'],
            ['Cement 50kg', 'BLD-001', 680, 780, 'Building materials'], ['Nails 1kg', 'BLD-002', 130, 200, 'Building materials'],
        ]],
        'restaurant' => ['Savanna Cafe', [
            ['Chicken and Chips', 'MEL-001', 220, 450, 'Meals'], ['Beef Pilau', 'MEL-002', 150, 320, 'Meals'],
            ['Samosa', 'SNC-001', 25, 60, 'Snacks'], ['Chapati', 'SNC-002', 10, 30, 'Snacks'],
            ['Kenyan Tea', 'HOT-001', 20, 60, 'Hot drinks'], ['Cappuccino', 'HOT-002', 90, 220, 'Hot drinks'],
            ['Fresh Juice', 'CLD-001', 80, 180, 'Cold drinks'], ['Cake Slice', 'DST-001', 100, 250, 'Desserts'],
        ]],
        'salon' => ['Urembo Salon', [
            ['Braiding Hair Pack', 'HRP-001', 150, 280, 'Hair products'], ['Hair Food 200g', 'HRP-002', 180, 320, 'Hair products'],
            ['Beard Oil 50ml', 'BRD-001', 250, 500, 'Beard care'], ['Aftershave 100ml', 'BRD-002', 300, 550, 'Beard care'],
            ['Face Scrub', 'SKC-001', 280, 480, 'Skincare'], ['Nail Polish Remover', 'NLC-001', 80, 180, 'Nail care'],
            ['Cuticle Oil', 'NLC-002', 120, 260, 'Nail care'], ['Satin Bonnet', 'ACS-001', 200, 400, 'Accessories'],
        ]],
        'pharmacy' => ['Afya Pharmacy', [
            ['Paracetamol 500mg (20)', 'PHM-001', 40, 80, 'Pain relief'], ['Ibuprofen 200mg (20)', 'PHM-002', 70, 130, 'Pain relief'],
            ['Cough Syrup 100ml', 'PHM-003', 150, 260, 'Cold and flu'], ['Vitamin C 1000mg', 'PHM-004', 250, 420, 'Vitamins'],
            ['Plasters (40)', 'PHM-005', 60, 120, 'First aid'], ['Antiseptic 250ml', 'PHM-006', 180, 300, 'First aid'],
            ['Baby Wipes (80)', 'PHM-007', 120, 220, 'Baby care'], ['Amoxicillin 500mg (21)', 'PHM-008', 180, 350, 'Prescription medicines'],
        ]],
        'general' => ['Mtaani General Store', [
            ['Exercise Book', 'GEN-001', 35, 60, 'Popular'], ['Ballpoint Pen', 'GEN-002', 12, 25, 'Popular'],
            ['Torch', 'GEN-003', 200, 350, 'New arrivals'], ['Umbrella', 'GEN-004', 280, 500, 'New arrivals'],
            ['Water Bottle', 'GEN-005', 150, 300, 'Offers'], ['Batteries Pair', 'GEN-006', 60, 120, 'Popular'],
            ['Padlock', 'GEN-007', 180, 320, 'Offers'], ['Plastic Basin', 'GEN-008', 220, 380, 'Popular'],
        ]],
    ];

    public function handle(StockService $stock, OrderService $orders): int
    {
        if (app()->isProduction()) {
            $this->error('Demo data is for local development only.');
            return self::FAILURE;
        }
        $password = $this->argument('password');

        if ($this->option('others')) {
            foreach (array_diff(array_keys(self::SHOPS), ['fashion']) as $type) {
                $email = "$type@demo.test";
                if (User::where('email', $email)->exists()) {
                    $this->warn("$email already exists, skipped.");
                    continue;
                }
                $this->createShop($type, $email, $password, $stock, $orders);
            }

            return self::SUCCESS;
        }

        $type = $this->option('type');
        $email = $this->argument('email');
        if (! isset(self::SHOPS[$type])) {
            $this->error('Unknown type. Use one of: '.implode(', ', array_keys(self::SHOPS)));
            return self::FAILURE;
        }
        if (User::where('email', $email)->exists()) {
            $this->error("$email already exists. Pass another email: php artisan storehub:demo other@demo.test");
            return self::FAILURE;
        }
        $this->createShop($type, $email, $password, $stock, $orders);

        return self::SUCCESS;
    }

    private function createShop(string $type, string $email, string $password, StockService $stock, OrderService $orders): void
    {
        [$shopName, $catalogue] = self::SHOPS[$type];

        DB::transaction(function () use ($type, $shopName, $catalogue, $email, $password, $stock, $orders) {
            $owner = User::create(['name' => 'Jane Wanjiku', 'email' => $email, 'password' => $password]);
            $business = Business::create([
                'name' => $shopName, 'slug' => Str::slug($shopName).'-'.Str::lower(Str::random(6)),
                'country_code' => 'KE', 'currency_code' => 'KES', 'trial_ends_at' => now()->addDays(14),
            ]);
            $business->update(['settings' => ['shop_type' => $type]]);
            $owner->businesses()->attach($business, ['role' => 'owner']);

            Tenant::set($business->id);
            try {
                $location = Location::create(['name' => 'Main shop']);

                $categories = collect(config("shop_types.$type.categories"))
                    ->mapWithKeys(fn ($name) => [$name => Category::create(['name' => $name])->id]);

                $products = collect($catalogue)->map(function ($p, $i) use ($stock, $location, $owner, $categories) {
                    $product = Product::create(['name' => $p[0], 'sku' => $p[1], 'cost_price' => $p[2], 'selling_price' => $p[3], 'category_id' => $categories[$p[4]]]);
                    // The fifth product ends up low on stock so the low-stock card has something to show.
                    $stock->move($location->id, $product->id, $i === 4 ? 30 : 200, 'receipt', $owner->id, 'Opening stock');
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

        $this->info("Demo business \"$shopName\" created: 8 products, 8 customers, 28 orders.");
        $this->line("Login: $email  /  $password");
    }
}

