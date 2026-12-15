<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ai_usage_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('user_id')->nullable();
            $t->string('kind', 30);                       // assistant | product_description | marketing_copy
            $t->string('model', 60);
            $t->unsignedInteger('prompt_tokens')->default(0);
            $t->unsignedInteger('completion_tokens')->default(0);
            $t->decimal('cost_usd', 12, 6)->nullable();
            $t->string('status', 10)->default('pending'); // pending | ok
            $t->timestamps();
            $t->index(['business_id', 'created_at']);
        });

        Schema::table('subscription_plans', function (Blueprint $t) {
            $t->unsignedInteger('ai_monthly_limit')->default(30);
        });
        foreach (['starter' => 50, 'business' => 300, 'professional' => 1000] as $code => $limit) {
            DB::table('subscription_plans')->where('code', $code)->update(['ai_monthly_limit' => $limit]);
        }
    }

    public function down(): void
    {
        Schema::table('subscription_plans', function (Blueprint $t) {
            $t->dropColumn('ai_monthly_limit');
        });
        Schema::dropIfExists('ai_usage_logs');
    }
};
