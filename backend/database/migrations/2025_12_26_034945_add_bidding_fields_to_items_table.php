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
        Schema::table('items', function (Blueprint $table) {
            $table->dateTime('bid_start_date')->nullable()->after('min_bid_price');
            $table->dateTime('bid_end_date')->nullable()->after('bid_start_date');
            $table->decimal('bid_increment', 10, 2)->nullable()->after('bid_end_date');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('items', function (Blueprint $table) {
            $table->dropColumn(['bid_start_date', 'bid_end_date', 'bid_increment']);
        });
    }
};
