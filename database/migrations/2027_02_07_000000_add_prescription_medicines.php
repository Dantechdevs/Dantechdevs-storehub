<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', fn (Blueprint $t) => $t->boolean('prescription_only')->default(false));
        Schema::table('orders', fn (Blueprint $t) => $t->string('prescription_ref', 120)->nullable());
    }

    public function down(): void
    {
        Schema::table('products', fn (Blueprint $t) => $t->dropColumn('prescription_only'));
        Schema::table('orders', fn (Blueprint $t) => $t->dropColumn('prescription_ref'));
    }
};
