<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A shopper's basket. Guests are identified only by a secret token; we keep its hash.
        Schema::create('carts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->char('token_hash', 64)->unique();
            $t->string('status', 20)->default('open');   // open | converted
            $t->dateTime('expires_at');
            $t->timestamps();
            $t->unique(['business_id', 'id']);
            $t->index(['status', 'expires_at']);
        });

        Schema::create('cart_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('cart_id');
            $t->unsignedBigInteger('product_id');
            $t->unsignedInteger('quantity');
            $t->timestamps();
            $t->unique(['cart_id', 'product_id']);
            $t->foreign(['business_id', 'cart_id'])->references(['business_id', 'id'])->on('carts')->cascadeOnDelete();
            $t->foreign(['business_id', 'product_id'])->references(['business_id', 'id'])->on('products');
        });

        Schema::create('customer_addresses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('customer_id');
            $t->string('address_line', 200);
            $t->string('town', 100)->nullable();
            $t->string('county', 100)->nullable();
            $t->string('notes', 200)->nullable();
            $t->boolean('is_default')->default(false);
            $t->timestamps();
            $t->index(['business_id', 'customer_id']);
            $t->foreign(['business_id', 'customer_id'])->references(['business_id', 'id'])->on('customers')->cascadeOnDelete();
        });

        // Where an order came from, and which cart (secret) may look it up.
        Schema::table('orders', function (Blueprint $t) {
            $t->string('source', 20)->default('staff');   // staff | storefront
            $t->unsignedBigInteger('cart_id')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $t) {
            $t->dropIndex(['cart_id']);
            $t->dropColumn(['source', 'cart_id']);
        });
        Schema::dropIfExists('customer_addresses');
        Schema::dropIfExists('cart_items');
        Schema::dropIfExists('carts');
    }
};
