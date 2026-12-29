<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class PaymentAccount extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['account_type', 'shortcode', 'till_number', 'consumer_key', 'consumer_secret',
        'passkey', 'environment', 'status', 'test_checkout_request_id', 'verified_at'];
    protected $hidden = ['consumer_key', 'consumer_secret', 'passkey'];
    protected $casts = ['consumer_key' => 'encrypted', 'consumer_secret' => 'encrypted',
        'passkey' => 'encrypted', 'verified_at' => 'datetime'];

    /** The account customers pay into now. A live server never takes money through a sandbox account. */
    public static function active(): ?self
    {
        return static::where('status', 'verified')
            ->when(app()->isProduction(), fn ($q) => $q->where('environment', 'production'))
            ->latest('id')->first();
    }
}
