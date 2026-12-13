<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Business extends Model
{
    protected $fillable = ['name', 'slug', 'country_code', 'currency_code', 'trial_ends_at'];
    protected $casts = ['trial_ends_at' => 'datetime'];
}
