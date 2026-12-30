<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('restaurant_tables', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name', 40);
            $t->unsignedSmallInteger('seats')->default(4);
            $t->timestamps();
            $t->unique(['business_id', 'name']);
        });

        // Every order that is sent to the kitchen has a table and a kitchen status; ordinary sales keep both empty.
        Schema::table('orders', function (Blueprint $t) {
            $t->unsignedBigInteger('table_id')->nullable()->index();
            $t->string('kitchen_status', 20)->nullable()->index();
            $t->string('kitchen_note', 200)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $t) {
            $t->dropColumn(['table_id', 'kitchen_status', 'kitchen_note']);
        });
        Schema::dropIfExists('restaurant_tables');
    }
};
