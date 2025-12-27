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
        Schema::create('items', function (Blueprint $table) {
            $table->increments('item_id');
            $table->unsignedInteger('owner_id');
            $table->unsignedInteger('category_id');
            $table->string('item_name', 100);
            $table->text('description')->nullable();
            $table->string('image_url', 255)->nullable();
            $table->enum('status', ['Available', 'Borrowed', 'Under Bidding', 'Unavailable'])->default('Available');
            $table->decimal('rental_fee', 10, 2)->nullable();
            $table->decimal('deposit_fee', 10, 2)->nullable();
            $table->decimal('min_bid_price', 10, 2)->nullable();
            $table->integer('duration_days')->nullable();
            $table->dateTime('date_posted')->default(now());
            $table->timestamps();

            $table->foreign('owner_id')->references('user_id')->on('users')->onDelete('cascade');
            $table->foreign('category_id')->references('category_id')->on('categories')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('items');
    }
};
