<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Borrower>
 */
class BorrowerFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $prefix = fake()->numberBetween(211, 251);
        $suffix = str_pad((string)fake()->numberBetween(0, 99999), 5, '0', STR_PAD_LEFT);
        $fullName = fake()->unique()->name();
        $nameParts = explode(' ', $fullName);
        $firstName = strtolower($nameParts[0]);
        $lastName = isset($nameParts[1]) ? strtolower($nameParts[1]) : '';
        $email = $firstName . '.' . $lastName . '@carsu.edu.ph';
        return [
            'id_number' => $prefix.'-'.$suffix,
            'full_name' => $fullName,
            'email' => $email,
            'password_hash' => Hash::make('password'),
            'department' => fake()->randomElement(['CCIS','CEGS','CHASS','CED','CMNS','COFES','CAA']),
            'contact_number' => '09'.fake()->numberBetween(100000000,999999999),
            'profile_image' => fake()->imageUrl(),
            'trust_score' => 100,
            'reputation_level' => fake()->randomElement(['Bronze','Silver','Gold','Platinum']),
            'date_registered' => now(),
            'remember_token' => Str::random(10),
        ];
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            // no email verification field in schema
        ]);
    }
}
