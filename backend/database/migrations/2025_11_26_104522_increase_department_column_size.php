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
        // Increase department column size in borrowers table
        Schema::table('borrowers', function (Blueprint $table) {
            $table->string('department', 100)->nullable()->change();
        });

        // Increase department column size in owners table
        Schema::table('owners', function (Blueprint $table) {
            $table->string('department', 100)->nullable()->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Revert department column size in borrowers table
        Schema::table('borrowers', function (Blueprint $table) {
            $table->string('department', 50)->nullable()->change();
        });

        // Revert department column size in owners table
        Schema::table('owners', function (Blueprint $table) {
            $table->string('department', 50)->nullable()->change();
        });
    }
};
