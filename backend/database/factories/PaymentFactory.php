<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Payment>
 */
class PaymentFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'borrower_id' => \App\Models\Borrower::factory(),
            'owner_id' => \App\Models\Owner::factory(),
            'item_id' => \App\Models\Item::factory(),
            'request_id' => null,
            'unlisted_request_id' => null,
            'amount' => fake()->randomFloat(2, 20, 400),
            'payment_method' => fake()->randomElement(['Cash','GCash','Online']),
            'payment_status' => fake()->randomElement(['Pending','Completed','Refunded']),
            'date_paid' => now(),
        ];
    }
}
