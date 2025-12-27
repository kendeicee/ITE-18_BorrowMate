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
        // Update requested_unlisted_items
        Schema::table('requested_unlisted_items', function (Blueprint $table) {
            $table->dropForeign(['requester_id']);
            $table->foreign('requester_id')->references('user_id')->on('borrowers')->onDelete('cascade');
        });

        // Update request_item
        Schema::table('request_item', function (Blueprint $table) {
            $table->dropForeign(['borrower_id']);
            $table->foreign('borrower_id')->references('user_id')->on('borrowers')->onDelete('cascade');
        });

        // Update biddings
        Schema::table('biddings', function (Blueprint $table) {
            $table->dropForeign(['bidder_id']);
            $table->foreign('bidder_id')->references('user_id')->on('borrowers')->onDelete('cascade');
        });

        // Update payments
        Schema::table('payments', function (Blueprint $table) {
            $table->dropForeign(['borrower_id']);
            $table->foreign('borrower_id')->references('user_id')->on('borrowers')->onDelete('cascade');
            $table->dropForeign(['owner_id']);
            $table->foreign('owner_id')->references('owner_id')->on('owners')->onDelete('cascade');
        });

        // Update messages
        Schema::table('messages', function (Blueprint $table) {
            $table->dropForeign(['sender_id']);
            $table->foreign('sender_id')->references('user_id')->on('borrowers')->onDelete('cascade');
            $table->dropForeign(['receiver_id']);
            $table->foreign('receiver_id')->references('user_id')->on('borrowers')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Reverse requested_unlisted_items
        Schema::table('requested_unlisted_items', function (Blueprint $table) {
            $table->dropForeign(['requester_id']);
            $table->foreign('requester_id')->references('user_id')->on('users')->onDelete('cascade');
        });

        // Reverse request_item
        Schema::table('request_item', function (Blueprint $table) {
            $table->dropForeign(['borrower_id']);
            $table->foreign('borrower_id')->references('user_id')->on('users')->onDelete('cascade');
        });

        // Reverse biddings
        Schema::table('biddings', function (Blueprint $table) {
            $table->dropForeign(['bidder_id']);
            $table->foreign('bidder_id')->references('user_id')->on('users')->onDelete('cascade');
        });

        // Reverse payments
        Schema::table('payments', function (Blueprint $table) {
            $table->dropForeign(['borrower_id']);
            $table->foreign('borrower_id')->references('user_id')->on('users')->onDelete('cascade');
            $table->dropForeign(['owner_id']);
            $table->foreign('owner_id')->references('user_id')->on('users')->onDelete('cascade');
        });

        // Reverse messages
        Schema::table('messages', function (Blueprint $table) {
            $table->dropForeign(['sender_id']);
            $table->foreign('sender_id')->references('user_id')->on('users')->onDelete('cascade');
            $table->dropForeign(['receiver_id']);
            $table->foreign('receiver_id')->references('user_id')->on('users')->onDelete('cascade');
        });
    }
};
