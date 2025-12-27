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
        Schema::table('owners', function (Blueprint $table) {
            $table->enum('verification_status', ['Pending', 'Verified', 'Rejected'])->default('Pending')->after('reputation_level');
            $table->integer('active_items_count')->default(0)->after('verification_status');
            $table->integer('total_items_listed')->default(0)->after('active_items_count');
            $table->integer('response_rate')->default(100)->after('total_items_listed');
            $table->decimal('average_rating', 3, 2)->default(0.00)->after('response_rate');
            $table->integer('total_ratings_count')->default(0)->after('average_rating');
            $table->decimal('total_earnings', 10, 2)->default(0.00)->after('total_ratings_count');
            $table->integer('lending_history_score')->default(100)->after('total_earnings');
            $table->enum('listing_fee_status', ['Free', 'Paid'])->nullable()->after('lending_history_score');
            $table->json('business_hours')->nullable()->after('listing_fee_status');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('owners', function (Blueprint $table) {
            $table->dropColumn([
                'verification_status',
                'active_items_count',
                'total_items_listed',
                'response_rate',
                'average_rating',
                'total_ratings_count',
                'total_earnings',
                'lending_history_score',
                'listing_fee_status',
                'business_hours',
            ]);
        });
    }
};
