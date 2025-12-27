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
        Schema::table('request_item', function (Blueprint $table) {
            $table->unsignedInteger('community_post_id')->nullable()->after('item_id');
            $table->foreign('community_post_id')->references('unlisted_request_id')->on('requested_unlisted_items')->onDelete('set null');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('request_item', function (Blueprint $table) {
            $table->dropForeign(['community_post_id']);
            $table->dropColumn('community_post_id');
        });
    }
};
