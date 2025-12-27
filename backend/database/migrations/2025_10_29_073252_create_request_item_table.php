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
        Schema::create('request_item', function (Blueprint $table) {
            $table->increments('request_id');
            $table->unsignedInteger('borrower_id');
            $table->unsignedInteger('item_id');
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->enum('request_status', ['Pending', 'Approved', 'Rejected', 'Returned'])->default('Pending');
            $table->dateTime('date_requested')->default(now());
            $table->integer('borrower_rating')->nullable();
            $table->integer('owner_rating')->nullable();
            $table->text('feedback_comment')->nullable();
            $table->timestamps();

            $table->foreign('borrower_id')->references('user_id')->on('users')->onDelete('cascade');
            $table->foreign('item_id')->references('item_id')->on('items')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('request_item');
    }
};
