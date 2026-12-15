<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('subscription_plans', function (Blueprint $t) {
            $t->id();
            $t->string('code', 30)->unique();
            $t->string('name', 60);
            $t->decimal('price', 14, 2);
            $t->char('currency_code', 3);
            $t->timestamps();
        });
        foreach (['starter' => 1000, 'business' => 2000, 'professional' => 3500] as $code => $price) {
            DB::table('subscription_plans')->insert(['code' => $code, 'name' => ucfirst($code),
                'price' => $price, 'currency_code' => 'KES', 'created_at' => now(), 'updated_at' => now()]);
        }
        Schema::create('subscriptions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->unique()->constrained()->cascadeOnDelete();
            $t->foreignId('plan_id')->constrained('subscription_plans');
            $t->foreignId('next_plan_id')->nullable()->constrained('subscription_plans');
            $t->dateTime('period_start');
            $t->dateTime('period_end');
            $t->timestamps();
        });
        Schema::create('subscription_invoices', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('number', 40)->unique();
            $t->decimal('amount', 14, 2);
            $t->char('currency_code', 3);
            $t->dateTime('period_start');
            $t->dateTime('period_end');
            $t->dateTime('due_at');
            $t->dateTime('paid_at')->nullable();
            $t->string('reference', 60)->nullable()->unique();
            $t->timestamps();
            $t->unique(['business_id', 'period_start']);
        });
    }

    public function down(): void
    {
        foreach (['subscription_invoices', 'subscriptions', 'subscription_plans'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
