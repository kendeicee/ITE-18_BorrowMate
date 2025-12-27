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
        Schema::create('requested_unlisted_items', function (Blueprint $table) {
            $table->increments('unlisted_request_id');
            $table->unsignedInteger('requester_id');
            $table->string('item_name', 100)->nullable();
            $table->text('description')->nullable();
            $table->string('category', 100)->nullable();
            $table->date('needed_from')->nullable();
            $table->date('needed_until')->nullable();
            $table->enum('request_status', ['Pending', 'Listed', 'Rejected'])->default('Pending');
            $table->dateTime('date_requested')->default(now());
            $table->timestamps();

            $table->foreign('requester_id')->references('user_id')->on('users')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('requested_unlisted_items');
    }
};
