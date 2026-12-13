<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_transactions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('order_id');
            $t->string('phone', 15);
            $t->decimal('amount', 14, 2);
            $t->string('status', 20)->default('pending');
            $t->string('checkout_request_id', 100)->nullable()->unique();
            $t->string('receipt', 30)->nullable()->unique();
            $t->string('result')->nullable();
            $t->timestamps();
            $t->foreign(['business_id', 'order_id'])->references(['business_id', 'id'])->on('orders');
        });
        Schema::create('payment_callbacks', function (Blueprint $t) {
            $t->id();
            $t->string('checkout_request_id', 100)->index();
            $t->json('payload');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_callbacks');
        Schema::dropIfExists('payment_transactions');
    }
};
