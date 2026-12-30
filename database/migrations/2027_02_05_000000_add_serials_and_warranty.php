<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', fn (Blueprint $t) => $t->unsignedSmallInteger('warranty_months')->nullable());
        Schema::create('product_serials', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('product_id')->constrained()->cascadeOnDelete();
            $t->string('serial', 64);
            $t->foreignId('order_item_id')->nullable()->constrained()->nullOnDelete();
            $t->date('warranty_ends_on')->nullable();
            $t->timestamps();
            $t->unique(['business_id', 'serial']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('product_serials');
        Schema::table('products', fn (Blueprint $t) => $t->dropColumn('warranty_months'));
    }
};
