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
        Schema::table('borrowers', function (Blueprint $table) {
            $table->integer('borrowing_limit')->default(5)->after('reputation_level');
            $table->integer('active_borrows_count')->default(0)->after('borrowing_limit');
            $table->integer('total_borrows_count')->default(0)->after('active_borrows_count');
            $table->integer('late_returns_count')->default(0)->after('total_borrows_count');
            $table->integer('penalty_count')->default(0)->after('late_returns_count');
            $table->integer('borrowing_history_score')->default(100)->after('penalty_count');
            $table->json('preferred_categories')->nullable()->after('borrowing_history_score');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('borrowers', function (Blueprint $table) {
            $table->dropColumn([
                'borrowing_limit',
                'active_borrows_count',
                'total_borrows_count',
                'late_returns_count',
                'penalty_count',
                'borrowing_history_score',
                'preferred_categories',
            ]);
        });
    }
};
