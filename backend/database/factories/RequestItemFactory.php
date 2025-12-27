<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\RequestItem>
 */
class RequestItemFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $start = now()->addDays(fake()->numberBetween(1,5))->toDateString();
        $end = now()->addDays(fake()->numberBetween(6,15))->toDateString();
        return [
            'borrower_id' => \App\Models\Borrower::factory(),
            'item_id' => \App\Models\Item::factory(),
            'start_date' => $start,
            'end_date' => $end,
            'request_status' => fake()->randomElement(['Pending', 'Approved', 'Rejected', 'Returned']),
            'borrower_rating' => fake()->optional(0.5)->numberBetween(1, 5),
            'owner_rating' => fake()->optional(0.5)->numberBetween(1, 5),
            'feedback_comment' => fake()->optional(0.5)->sentence(),
            'date_requested' => now(),
        ];
    }
}
