<?php
namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Model;

class AiUsageLog extends Model
{
    use BelongsToBusiness;

    protected $fillable = ['user_id', 'kind', 'model', 'prompt_tokens', 'completion_tokens', 'cost_usd', 'status'];
}
