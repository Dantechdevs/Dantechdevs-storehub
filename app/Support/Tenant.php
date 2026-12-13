<?php
namespace App\Support;

use Illuminate\Support\Facades\Context;
use RuntimeException;

class Tenant
{
    public static function set(int $id): void { Context::addHidden('business_id', $id); }
    public static function forget(): void { Context::forgetHidden('business_id'); }

    /** Fails closed: no tenant means no tenant data. */
    public static function id(): int
    {
        return Context::getHidden('business_id') ?? throw new RuntimeException('No tenant context.');
    }
}
