<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('announcements', fn (Blueprint $t) => $t->string('audience', 10)->default('all'));
        Schema::create('platform_profile', function (Blueprint $t) {
            $t->string('key', 40)->primary();
            $t->string('value', 190);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_profile');
        Schema::table('announcements', fn (Blueprint $t) => $t->dropColumn('audience'));
    }
};
