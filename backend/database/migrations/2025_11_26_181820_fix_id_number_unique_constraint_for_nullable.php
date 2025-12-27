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
        // For borrowers table - drop unique index if it exists and recreate to allow multiple NULLs
        try {
            $indexes = DB::select("SHOW INDEX FROM borrowers WHERE Column_name = 'id_number'");
            if (!empty($indexes)) {
                $indexName = $indexes[0]->Key_name;
                DB::statement("ALTER TABLE borrowers DROP INDEX `{$indexName}`");
            }
        } catch (\Exception $e) {
            // Index might not exist or already dropped
        }
        
        // Recreate unique index (MySQL allows multiple NULLs in unique columns)
        Schema::table('borrowers', function (Blueprint $table) {
            $table->unique('id_number', 'borrowers_id_number_unique');
        });

        // For owners table - drop unique index if it exists and recreate to allow multiple NULLs
        try {
            $indexes = DB::select("SHOW INDEX FROM owners WHERE Column_name = 'id_number'");
            if (!empty($indexes)) {
                $indexName = $indexes[0]->Key_name;
                DB::statement("ALTER TABLE owners DROP INDEX `{$indexName}`");
            }
        } catch (\Exception $e) {
            // Index might not exist or already dropped
        }
        
        // Recreate unique index (MySQL allows multiple NULLs in unique columns)
        Schema::table('owners', function (Blueprint $table) {
            $table->unique('id_number', 'owners_id_number_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // This migration doesn't need a down method as it's just fixing the index
    }
};
