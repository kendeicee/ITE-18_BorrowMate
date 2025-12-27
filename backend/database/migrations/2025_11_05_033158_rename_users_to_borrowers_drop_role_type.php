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
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('role_type');
        });

        Schema::rename('users', 'borrowers');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::rename('borrowers', 'users');

        Schema::table('users', function (Blueprint $table) {
            $table->enum('role_type', ['Borrower', 'Owner', 'Both'])->default('Both');
        });
    }
};
