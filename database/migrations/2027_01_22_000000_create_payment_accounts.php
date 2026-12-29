<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A saved row is never edited: new details make a new row, so a pending payment
        // is always checked with the credentials that started it.
        Schema::create('payment_accounts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('provider', 20)->default('mpesa');
            $t->string('account_type', 10);
            $t->string('shortcode', 10);
            $t->string('till_number', 10)->nullable();
            $t->text('consumer_key');
            $t->text('consumer_secret');
            $t->text('passkey');
            $t->string('environment', 10);
            $t->string('status', 10)->default('pending');
            $t->string('test_checkout_request_id', 100)->nullable();
            $t->timestamp('verified_at')->nullable();
            $t->timestamps();
            $t->index(['business_id', 'status']);
        });
        Schema::table('payment_transactions', function (Blueprint $t) {
            $t->unsignedBigInteger('payment_account_id')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('payment_transactions', function (Blueprint $t) {
            $t->dropIndex(['payment_account_id']);
            $t->dropColumn('payment_account_id');
        });
        Schema::dropIfExists('payment_accounts');
    }
};
