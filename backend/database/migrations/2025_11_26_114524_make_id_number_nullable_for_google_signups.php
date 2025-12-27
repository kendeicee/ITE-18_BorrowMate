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
        // Make id_number nullable in borrowers table for Google sign-ups
        Schema::table('borrowers', function (Blueprint $table) {
            $table->string('id_number', 20)->nullable()->change();
        });

        // Make id_number nullable in owners table for Google sign-ups
        Schema::table('owners', function (Blueprint $table) {
            $table->string('id_number', 20)->nullable()->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Revert id_number to required (not nullable)
        Schema::table('borrowers', function (Blueprint $table) {
            $table->string('id_number', 20)->nullable(false)->change();
        });

        Schema::table('owners', function (Blueprint $table) {
            $table->string('id_number', 20)->nullable(false)->change();
        });
    }
};
