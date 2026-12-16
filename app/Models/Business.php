<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Business extends Model
{
    protected $fillable = [
        'name', 'slug', 'country_code', 'currency_code', 'trial_ends_at',
        'phone', 'email', 'address', 'timezone', 'description', 'logo_url', 'latitude', 'longitude', 'settings',
    ];
    protected $casts = ['trial_ends_at' => 'datetime', 'settings' => 'array'];

    public function users()
    {
        return $this->belongsToMany(User::class, 'business_users')->withPivot('role')->withTimestamps();
    }
}
