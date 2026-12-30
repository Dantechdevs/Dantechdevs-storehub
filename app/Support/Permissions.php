<?php
namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** The one place that says what each business role may do. Super Admin is separate (platform level). */
class Permissions
{
    /** Optional modules the Super Admin can switch off for the whole platform. */
    public const MODULES = ['marketing.manage' => 'Marketing and coupons', 'ai.use' => 'AI tools', 'reports.view' => 'Reports'];

    private const CACHE = 'permissions.off.';

    private const MANAGER = [
        'catalog.manage', 'costs.view', 'stock.view', 'stock.manage', 'orders.view', 'sales.manage',
        'customers.view', 'reports.view', 'marketing.manage', 'ai.use', 'settings.manage', 'team.manage',
        'billing.view',
    ];

    private const SELLER = ['orders.view', 'sales.manage', 'customers.view', 'stock.view'];

    private const STOCK = ['catalog.manage', 'costs.view', 'stock.view', 'stock.manage'];

    private const ROLES = [
        'owner' => [...self::MANAGER, 'billing.manage', 'payments.account', 'audit.view'],
        'manager' => self::MANAGER,
        'store_manager' => [...self::STOCK, 'orders.view', 'sales.manage', 'customers.view', 'reports.view'],
        'cashier' => self::SELLER,
        'sales_attendant' => self::SELLER,
        'accountant' => ['orders.view', 'customers.view', 'stock.view', 'costs.view', 'reports.view', 'billing.view'],
        'inventory_officer' => self::STOCK,
        // Names kept for older accounts.
        'sales' => self::SELLER,
        'inventory' => self::STOCK,
    ];

    /** @return list<string> An unknown role gets nothing. */
    public static function for(?string $role): array
    {
        $business = \Illuminate\Support\Facades\Context::getHidden('business_id');

        return array_values(array_diff(self::ROLES[$role] ?? [], self::switchedOff($business)));
    }

    /** Platform-wide and per-business switches. Read once per request, because one page asks many times. */
    private static function switchedOff(?int $business): array
    {
        $bag = request()->attributes;
        $key = self::CACHE.($business ?? 'platform');

        if (! $bag->has($key)) {
            $off = DB::table('disabled_modules')->pluck('key')->all();
            if ($business) {
                $off = [...$off, ...DB::table('business_disabled_modules')->where('business_id', $business)->pluck('key')->all()];
            }
            $bag->set($key, $off);
        }

        return $bag->get($key);
    }

    /** Call after changing a switch, so the rest of the same request sees it. */
    public static function flush(): void
    {
        $bag = request()->attributes;
        foreach (array_keys($bag->all()) as $key) {
            if (str_starts_with($key, self::CACHE)) {
                $bag->remove($key);
            }
        }
    }

    public static function allows(Request $request, string $permission): bool
    {
        return in_array($permission, self::for($request->attributes->get('role')), true);
    }

    public static function authorize(Request $request, string $permission): void
    {
        abort_unless(self::allows($request, $permission), 403, 'Your role cannot do this.');
    }
}
