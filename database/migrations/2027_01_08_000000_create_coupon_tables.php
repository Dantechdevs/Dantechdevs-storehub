<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('coupons', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('code', 40);
            $t->string('type', 10);                       // percent | fixed
            $t->decimal('value', 14, 2);
            $t->decimal('min_order', 14, 2)->default(0);
            $t->unsignedInteger('max_uses')->nullable();
            $t->unsignedInteger('used_count')->default(0);
            $t->timestamp('starts_at')->nullable();
            $t->timestamp('expires_at')->nullable();
            $t->boolean('active')->default(true);
            $t->timestamps();
            $t->unique(['business_id', 'id']);
            $t->unique(['business_id', 'code']);
        });

        Schema::create('coupon_redemptions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('coupon_id');
            $t->unsignedBigInteger('order_id');
            $t->decimal('amount', 14, 2);
            $t->timestamp('released_at')->nullable();     // set when the order is cancelled
            $t->timestamps();
            $t->unique('order_id');
            $t->foreign(['business_id', 'coupon_id'])->references(['business_id', 'id'])->on('coupons');
            $t->foreign(['business_id', 'order_id'])->references(['business_id', 'id'])->on('orders');
        });

        Schema::table('orders', function (Blueprint $t) {
            $t->decimal('subtotal', 14, 2)->default(0);
            $t->decimal('discount_total', 14, 2)->default(0);
            $t->string('coupon_code', 40)->nullable();
        });
        DB::table('orders')->update(['subtotal' => DB::raw('total')]);   // old orders had no discount
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $t) {
            $t->dropColumn(['subtotal', 'discount_total', 'coupon_code']);
        });
        Schema::dropIfExists('coupon_redemptions');
        Schema::dropIfExists('coupons');
    }
};
