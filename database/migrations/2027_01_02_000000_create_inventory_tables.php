<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', fn (Blueprint $t) => $t->unique(['business_id', 'id']));

        Schema::create('locations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name', 100);
            $t->timestamps();
            $t->unique(['business_id', 'id']);
            $t->unique(['business_id', 'name']);
        });
        Schema::create('inventories', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('location_id');
            $t->unsignedBigInteger('product_id');
            $t->integer('quantity')->default(0);
            $t->unsignedInteger('reorder_level')->default(0);
            $t->timestamps();
            $t->unique(['business_id', 'id']);
            $t->unique(['business_id', 'location_id', 'product_id']);
            $t->foreign(['business_id', 'location_id'])->references(['business_id', 'id'])->on('locations');
            $t->foreign(['business_id', 'product_id'])->references(['business_id', 'id'])->on('products');
        });
        Schema::create('stock_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('inventory_id');
            $t->foreignId('user_id')->constrained();
            $t->string('type', 20);
            $t->integer('quantity');
            $t->integer('balance_after');
            $t->string('note')->nullable();
            $t->timestamps();
            $t->foreign(['business_id', 'inventory_id'])->references(['business_id', 'id'])->on('inventories');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_movements');
        Schema::dropIfExists('inventories');
        Schema::dropIfExists('locations');
        Schema::table('products', fn (Blueprint $t) => $t->dropUnique(['business_id', 'id']));
    }
};
