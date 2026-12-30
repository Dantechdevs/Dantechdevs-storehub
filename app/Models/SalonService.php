<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class SalonService extends Model
{
    use BelongsToBusiness;

    protected $table = 'salon_services';

    protected $fillable = ['name', 'duration_minutes', 'price', 'active'];

    protected $casts = ['active' => 'boolean', 'duration_minutes' => 'integer', 'price' => 'decimal:2'];
}
