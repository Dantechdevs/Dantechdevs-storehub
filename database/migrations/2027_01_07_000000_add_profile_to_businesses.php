<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('businesses', function (Blueprint $t) {
            $t->string('phone', 30)->nullable();
            $t->string('email')->nullable();
            $t->string('address')->nullable();
            $t->string('timezone', 64)->default('Africa/Nairobi');
            $t->text('description')->nullable();
            $t->string('logo_url', 2048)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('businesses', function (Blueprint $t) {
            $t->dropColumn(['phone', 'email', 'address', 'timezone', 'description', 'logo_url']);
        });
    }
};
