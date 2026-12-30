<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('disabled_modules', fn (Blueprint $t) => $t->string('key', 40)->primary());
        Schema::create('announcements', function (Blueprint $t) {
            $t->id();
            $t->string('title', 120);
            $t->text('body');
            $t->timestamps();
        });
        Schema::create('support_tickets', function (Blueprint $t) {
            $t->id();
            $t->foreignId('business_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('subject', 120);
            $t->text('message');
            $t->text('reply')->nullable();
            $t->string('status', 10)->default('open');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['support_tickets', 'announcements', 'disabled_modules'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
