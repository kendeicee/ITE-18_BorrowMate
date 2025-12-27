<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Update existing payments with old values
        DB::table('payments')
            ->where('payment_method', 'Cash')
            ->update(['payment_method' => 'Cash on Pick-up']);
        
        DB::table('payments')
            ->where('payment_method', 'Online')
            ->update(['payment_method' => 'GCash']);

        // Alter the enum column
        DB::statement("ALTER TABLE payments MODIFY COLUMN payment_method ENUM('GCash', 'Cash on Pick-up') NOT NULL");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Revert to old values
        DB::table('payments')
            ->where('payment_method', 'Cash on Pick-up')
            ->update(['payment_method' => 'Cash']);
        
        DB::table('payments')
            ->where('payment_method', 'GCash')
            ->update(['payment_method' => 'GCash']);

        // Revert the enum column
        DB::statement("ALTER TABLE payments MODIFY COLUMN payment_method ENUM('Cash', 'GCash', 'Online') NOT NULL");
    }
};



