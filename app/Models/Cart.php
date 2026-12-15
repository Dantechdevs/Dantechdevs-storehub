<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Cart extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['token_hash', 'status', 'expires_at'];
    protected $casts = ['expires_at' => 'datetime'];

    public function items() { return $this->hasMany(CartItem::class); }

    /** The plain token is shown to the shopper once; only its hash is stored. Returns [cart, token]. */
    public static function issue(): array
    {
        $token = Str::random(40);
        $cart = static::create([
            'token_hash' => hash('sha256', $token), 'status' => 'open', 'expires_at' => now()->addDays(14),
        ]);

        return [$cart, $token];
    }

    /**
     * Null for an unknown, expired or other-store token (the tenant scope handles the last one).
     * A checked-out cart stays findable: its token is the shopper's proof of ownership of the order.
     */
    public static function fromToken(?string $token): ?self
    {
        if (! is_string($token) || strlen($token) !== 40) {
            return null;
        }

        return static::where('token_hash', hash('sha256', $token))
            ->where(fn ($q) => $q->where('status', 'converted')->orWhere('expires_at', '>', now()))
            ->first();
    }
}
