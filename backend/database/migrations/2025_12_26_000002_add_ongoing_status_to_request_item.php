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
        // Add Ongoing and Completed status to the enum
        DB::statement("ALTER TABLE request_item MODIFY COLUMN request_status ENUM('Pending', 'Approved', 'Rejected', 'Ongoing', 'Returned', 'Completed') DEFAULT 'Pending'");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Revert to original enum
        DB::statement("ALTER TABLE request_item MODIFY COLUMN request_status ENUM('Pending', 'Approved', 'Rejected', 'Returned') DEFAULT 'Pending'");
    }
};



