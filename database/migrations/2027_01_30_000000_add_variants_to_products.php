<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Each size and colour is a product of its own, so stock, sales and receipts need no change.
        Schema::table('products', function (Blueprint $t) {
            $t->unsignedBigInteger('variant_of')->nullable()->index();
            $t->string('base_name', 150)->nullable();
            $t->string('size', 30)->nullable();
            $t->string('colour', 30)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $t) {
            $t->dropIndex(['variant_of']);
            $t->dropColumn(['variant_of', 'base_name', 'size', 'colour']);
        });
    }
};
