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
        Schema::create('post_likes', function (Blueprint $table) {
            $table->increments('like_id');
            $table->unsignedInteger('post_id');
            $table->unsignedInteger('owner_id');
            $table->timestamps();

            $table->foreign('post_id')->references('unlisted_request_id')->on('requested_unlisted_items')->onDelete('cascade');
            $table->foreign('owner_id')->references('owner_id')->on('owners')->onDelete('cascade');
            
            // Ensure one like per owner per post
            $table->unique(['post_id', 'owner_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('post_likes');
    }
};
