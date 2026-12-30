<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('salon_services', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name', 80);
            $t->unsignedSmallInteger('duration_minutes');
            $t->decimal('price', 12, 2);
            $t->boolean('active')->default(true);
            $t->timestamps();
        });

        Schema::create('salon_stylists', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('name', 60);
            $t->boolean('active')->default(true);
            $t->timestamps();
        });

        Schema::create('appointments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('service_id')->constrained('salon_services');
            $t->foreignId('stylist_id')->constrained('salon_stylists');
            $t->string('customer_name', 100);
            $t->string('customer_phone', 20)->nullable();
            // Both in UTC. The price is copied so later price changes do not rewrite past bookings.
            $t->dateTime('starts_at');
            $t->dateTime('ends_at');
            $t->decimal('price', 12, 2);
            $t->string('status', 20)->default('booked');
            $t->string('note', 200)->nullable();
            $t->timestamps();
            $t->index(['business_id', 'starts_at']);
            $t->index(['stylist_id', 'starts_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('appointments');
        Schema::dropIfExists('salon_stylists');
        Schema::dropIfExists('salon_services');
    }
};
