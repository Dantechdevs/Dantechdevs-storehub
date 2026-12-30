<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class SalonStylist extends Model
{
    use BelongsToBusiness;

    protected $table = 'salon_stylists';

    protected $fillable = ['name', 'active'];

    protected $casts = ['active' => 'boolean'];
}
