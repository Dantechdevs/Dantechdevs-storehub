<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name', 100);
            $t->string('phone', 20);
            $t->string('email')->nullable();
            $t->timestamps();
            $t->unique(['business_id', 'id']);
            $t->unique(['business_id', 'phone']);
        });
        Schema::create('orders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('customer_id')->nullable();
            $t->unsignedBigInteger('location_id');
            $t->string('order_number', 20);
            $t->string('idempotency_key', 64);
            $t->string('status', 20)->default('pending');
            $t->string('payment_status', 20)->default('unpaid');
            $t->decimal('total', 14, 2)->default(0);
            $t->char('currency_code', 3);
            $t->string('delivery_address')->nullable();
            $t->timestamps();
            $t->unique(['business_id', 'id']);
            $t->unique(['business_id', 'order_number']);
            $t->unique(['business_id', 'idempotency_key']);
            $t->foreign(['business_id', 'customer_id'])->references(['business_id', 'id'])->on('customers');
            $t->foreign(['business_id', 'location_id'])->references(['business_id', 'id'])->on('locations');
        });
        Schema::create('order_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('order_id');
            $t->unsignedBigInteger('product_id');
            $t->string('name');
            $t->decimal('unit_price', 14, 2);
            $t->unsignedInteger('quantity');
            $t->decimal('line_total', 14, 2);
            $t->timestamps();
            $t->foreign(['business_id', 'order_id'])->references(['business_id', 'id'])->on('orders');
            $t->foreign(['business_id', 'product_id'])->references(['business_id', 'id'])->on('products');
        });
        Schema::create('order_status_histories', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('order_id');
            $t->foreignId('user_id')->constrained();
            $t->string('status', 20);
            $t->timestamps();
            $t->foreign(['business_id', 'order_id'])->references(['business_id', 'id'])->on('orders');
        });
    }

    public function down(): void
    {
        foreach (['order_status_histories', 'order_items', 'orders', 'customers'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
