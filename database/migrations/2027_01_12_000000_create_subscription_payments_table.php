<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Money paid to the platform for a subscription. Customer purchases stay in payment_transactions.
        Schema::create('subscription_payments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('invoice_id')->constrained('subscription_invoices');
            $t->string('phone', 15);
            $t->decimal('amount', 14, 2);
            $t->string('status', 20)->default('pending');   // pending | success | failed
            $t->string('checkout_request_id', 100)->nullable()->unique();
            $t->string('receipt', 30)->nullable()->unique();
            $t->string('result')->nullable();
            $t->timestamps();
            $t->index(['business_id', 'invoice_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('subscription_payments');
    }
};
