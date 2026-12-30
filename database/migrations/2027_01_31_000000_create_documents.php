<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('documents', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('type', 10);                  // quotation or invoice
            $t->unsignedInteger('sequence');
            $t->string('number', 20);
            $t->string('status', 10);
            $t->string('customer_name', 120);
            $t->string('customer_phone', 30)->nullable();
            $t->date('issue_date');
            $t->date('due_date')->nullable();        // pay by, or quotation valid until
            $t->unsignedBigInteger('location_id')->nullable();
            $t->json('items');
            $t->string('currency_code', 3);
            $t->decimal('subtotal', 14, 2);
            $t->decimal('discount', 14, 2)->default(0);
            $t->decimal('total', 14, 2);
            $t->decimal('amount_paid', 14, 2)->default(0);
            $t->string('notes', 1000)->nullable();
            $t->unsignedBigInteger('quotation_id')->nullable();
            $t->foreignId('user_id')->constrained();
            $t->timestamps();
            $t->unique(['business_id', 'type', 'sequence']);
        });
        Schema::create('document_payments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('document_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained();
            $t->decimal('amount', 14, 2);
            $t->string('method', 10);
            $t->string('reference', 60)->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_payments');
        Schema::dropIfExists('documents');
    }
};
