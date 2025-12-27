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
        Schema::table('requested_unlisted_items', function (Blueprint $table) {
            $table->longText('image_url')->nullable()->after('description');
            $table->decimal('budget', 10, 2)->nullable()->after('needed_until');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('requested_unlisted_items', function (Blueprint $table) {
            $table->dropColumn(['image_url', 'budget']);
        });
    }
};
