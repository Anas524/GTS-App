<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('gts_materials', function (Blueprint $table) {
            $table->string('sales_order_proforma_invoice')
                ->nullable()
                ->after('invoice_date');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('gts_materials', function (Blueprint $table) {
            $table->dropColumn('sales_order_proforma_invoice');
        });
    }
};
