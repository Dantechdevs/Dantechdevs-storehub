<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('business_disabled_modules', function (Blueprint $t) {
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->string('key', 40);
            $t->primary(['business_id', 'key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('business_disabled_modules');
    }
};
