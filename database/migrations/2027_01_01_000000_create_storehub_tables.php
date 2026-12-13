<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('businesses', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('slug')->unique();
            $t->char('country_code', 2);
            $t->char('currency_code', 3);
            $t->timestamp('trial_ends_at')->nullable();
            $t->timestamps();
        });
        Schema::create('business_users', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('role', 30);
            $t->timestamps();
            $t->unique(['business_id', 'user_id']);
        });
        Schema::create('categories', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name');
            $t->timestamps();
            $t->unique(['business_id', 'id']);
            $t->unique(['business_id', 'name']);
        });
        Schema::create('products', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('category_id')->nullable();
            $t->string('name');
            $t->string('sku', 64);
            $t->text('description')->nullable();
            $t->decimal('cost_price', 14, 2)->default(0);
            $t->decimal('selling_price', 14, 2);
            $t->timestamps();
            $t->unique(['business_id', 'sku']);
            $t->foreign(['business_id', 'category_id'])->references(['business_id', 'id'])->on('categories');
        });
    }

    public function down(): void
    {
        foreach (['products', 'categories', 'business_users', 'businesses'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
