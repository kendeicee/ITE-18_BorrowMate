<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\RequestedUnlistedItem>
 */
class RequestedUnlistedItemFactory extends Factory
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
            'requester_id' => \App\Models\Borrower::factory(),
            'item_name' => fake()->words(2, true),
            'description' => fake()->sentence(),
            'category' => fake()->randomElement(['Electronics','Books','Tools']),
            'needed_from' => $start,
            'needed_until' => $end,
            'request_status' => 'Pending',
            'date_requested' => now(),
        ];
    }
}
