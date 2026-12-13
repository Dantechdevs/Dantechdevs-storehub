<?php
namespace App\Models\Concerns;

use App\Support\Tenant;
use Illuminate\Database\Eloquent\Builder;

trait BelongsToBusiness
{
    protected static function bootBelongsToBusiness(): void
    {
        static::addGlobalScope('business', fn (Builder $q) =>
            $q->where($q->getModel()->qualifyColumn('business_id'), Tenant::id()));
        static::creating(fn ($model) => $model->business_id = Tenant::id());
    }
}
