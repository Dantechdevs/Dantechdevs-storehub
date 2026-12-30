<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subscription_plans', fn (Blueprint $t) => $t->json('features')->nullable());
        // Every plan has the same access today; the Super Admin edits these descriptions.
        DB::table('subscription_plans')->update(['features' => json_encode([
            'Online store', 'POS and inventory', 'M-Pesa with your own till or paybill', 'Staff roles',
        ])]);
    }

    public function down(): void
    {
        Schema::table('subscription_plans', fn (Blueprint $t) => $t->dropColumn('features'));
    }
};
