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
        // Use raw SQL to change column type to LONGTEXT for base64 image support (up to 4GB)
        \DB::statement('ALTER TABLE items MODIFY image_url LONGTEXT NULL');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Revert back to VARCHAR(255)
        \DB::statement('ALTER TABLE items MODIFY image_url VARCHAR(255) NULL');
    }
};
