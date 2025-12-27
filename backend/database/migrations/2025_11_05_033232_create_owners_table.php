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
        Schema::create('owners', function (Blueprint $table) {
            $table->increments('owner_id');
            $table->string('id_number', 20)->unique();
            $table->string('full_name', 100);
            $table->string('email', 100)->unique();
            $table->string('password_hash', 255)->nullable();
            $table->string('department', 50)->nullable();
            $table->string('contact_number', 15)->nullable();
            $table->string('profile_image', 255)->nullable();
            $table->integer('trust_score')->default(100);
            $table->dateTime('date_registered')->default(now());
            $table->enum('reputation_level', ['Bronze', 'Silver', 'Gold', 'Platinum'])->default('Bronze');
            $table->rememberToken();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('owners');
    }
};
