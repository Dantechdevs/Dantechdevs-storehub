<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Cost at the time of sale. Older lines stay null, so their profit is unknown.
        Schema::table('order_items', fn (Blueprint $t) => $t->decimal('cost_price', 14, 2)->nullable()->after('unit_price'));
    }

    public function down(): void
    {
        Schema::table('order_items', fn (Blueprint $t) => $t->dropColumn('cost_price'));
    }
};
