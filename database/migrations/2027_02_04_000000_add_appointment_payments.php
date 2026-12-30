<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A service line is not a stocked product, so it has no product id.
        Schema::table('order_items', fn (Blueprint $t) => $t->unsignedBigInteger('product_id')->nullable()->change());
        Schema::table('appointments', fn (Blueprint $t) => $t->unsignedBigInteger('order_id')->nullable()->index());
    }

    public function down(): void
    {
        // order_items.product_id stays nullable: service sales already recorded have no product.
        Schema::table('appointments', function (Blueprint $t) {
            $t->dropIndex(['order_id']);
            $t->dropColumn('order_id');
        });
    }
};
