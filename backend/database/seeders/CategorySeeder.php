<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $categories = [
            'Electronics',
            'Books',
            'Sports Equipment',
            'Musical Instruments',
            'Lab Equipment',
            'Tools',
            'Clothing & Accessories',
            'Furniture',
            'Study Materials',
            'Art Supplies',
            'Cooking & Kitchen',
        ];

        foreach ($categories as $categoryName) {
            Category::firstOrCreate(
                ['category_name' => $categoryName],
                ['category_name' => $categoryName]
            );
        }
    }
}
