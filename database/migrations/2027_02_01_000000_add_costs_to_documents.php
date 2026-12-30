<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Unit cost of each line when the invoice was made, kept apart so it is never sent to sellers.
        Schema::table('documents', fn (Blueprint $t) => $t->json('costs')->nullable());

        // Invoices made before this take today's product cost.
        DB::table('documents')->where('type', 'invoice')->orderBy('id')->each(function ($invoice) {
            $costs = array_map(fn ($line) => empty($line['product_id']) ? 0
                : (float) DB::table('products')->where('id', $line['product_id'])->value('cost_price'),
                json_decode($invoice->items, true));
            DB::table('documents')->where('id', $invoice->id)->update(['costs' => json_encode($costs)]);
        });
    }

    public function down(): void
    {
        Schema::table('documents', fn (Blueprint $t) => $t->dropColumn('costs'));
    }
};
