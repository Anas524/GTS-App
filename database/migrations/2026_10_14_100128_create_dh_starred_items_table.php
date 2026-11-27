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
        Schema::create('dh_starred_items', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->string('item_type', 20); // folder or file
            $table->unsignedBigInteger('item_id');
            $table->timestamps();

            $table->unique(
                ['user_id', 'item_type', 'item_id'],
                'dh_starred_user_item_unique'
            );

            $table->index(['item_type', 'item_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('dh_starred_items');
    }
};
