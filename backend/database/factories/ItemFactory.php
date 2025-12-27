<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Item>
 */
class ItemFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'owner_id' => \App\Models\Owner::factory(),
            'category_id' => \App\Models\Category::factory(),
            'item_name' => fake()->words(3, true),
            'description' => fake()->sentence(),
            'image_url' => fake()->imageUrl(),
            'status' => fake()->randomElement(['Available', 'Borrowed', 'Under Bidding', 'Unavailable']),
            'rental_fee' => fake()->randomFloat(2, 10, 500),
            'deposit_fee' => fake()->randomFloat(2, 0, 200),
            'min_bid_price' => fake()->optional(0.6)->randomFloat(2, 10, 500),
            'duration_days' => fake()->numberBetween(1, 30),
            'date_posted' => now(),
        ];
    }
}
