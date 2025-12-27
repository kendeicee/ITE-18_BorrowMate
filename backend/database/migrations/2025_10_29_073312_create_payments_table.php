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
        Schema::create('payments', function (Blueprint $table) {
            $table->increments('payment_id');
            $table->unsignedInteger('borrower_id');
            $table->unsignedInteger('owner_id');
            $table->unsignedInteger('item_id')->nullable();
            $table->unsignedInteger('request_id')->nullable();
            $table->unsignedInteger('unlisted_request_id')->nullable();
            $table->decimal('amount', 10, 2);
            $table->enum('payment_method', ['GCash', 'Cash on Pick-up']);
            $table->enum('payment_status', ['Pending', 'Completed', 'Refunded'])->default('Pending');
            $table->dateTime('date_paid')->nullable();
            $table->timestamps();

            $table->foreign('borrower_id')->references('user_id')->on('users')->onDelete('cascade');
            $table->foreign('owner_id')->references('user_id')->on('users')->onDelete('cascade');
            $table->foreign('item_id')->references('item_id')->on('items')->onDelete('set null');
            $table->foreign('request_id')->references('request_id')->on('request_item')->onDelete('set null');
            $table->foreign('unlisted_request_id')->references('unlisted_request_id')->on('requested_unlisted_items')->onDelete('set null');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
