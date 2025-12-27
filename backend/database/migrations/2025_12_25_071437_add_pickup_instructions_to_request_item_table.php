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
            $table->text('pickup_instructions')->nullable()->after('feedback_comment');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('request_item', function (Blueprint $table) {
            $table->dropColumn('pickup_instructions');
        });
    }
};
