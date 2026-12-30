<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_batches', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('inventory_id');
            $t->foreignId('supplier_id')->nullable()->constrained()->nullOnDelete();
            $t->string('batch_number', 60)->nullable();
            $t->date('expiry_date')->nullable();
            $t->unsignedInteger('received_quantity');
            $t->unsignedInteger('quantity');
            $t->timestamps();
            $t->foreign(['business_id', 'inventory_id'])->references(['business_id', 'id'])->on('inventories');
            $t->index(['business_id', 'expiry_date']);
        });
        // Which batch each movement touched, so a cancelled sale goes back where it came from.
        Schema::create('batch_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('stock_batch_id')->constrained()->cascadeOnDelete();
            $t->foreignId('stock_movement_id')->constrained()->cascadeOnDelete();
            $t->integer('quantity');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('batch_movements');
        Schema::dropIfExists('stock_batches');
    }
};
