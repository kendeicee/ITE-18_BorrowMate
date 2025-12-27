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
        Schema::create('item_listing_requests', function (Blueprint $table) {
            $table->increments('request_id');
            $table->unsignedInteger('post_id');
            $table->unsignedInteger('borrower_id');
            $table->unsignedInteger('owner_id');
            $table->timestamps();

            $table->foreign('post_id')->references('unlisted_request_id')->on('requested_unlisted_items')->onDelete('cascade');
            $table->foreign('borrower_id')->references('borrower_id')->on('borrowers')->onDelete('cascade');
            $table->foreign('owner_id')->references('owner_id')->on('owners')->onDelete('cascade');
            
            // Ensure a borrower can only request an owner once per post
            $table->unique(['post_id', 'borrower_id', 'owner_id'], 'unique_listing_request');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('item_listing_requests');
    }
};

