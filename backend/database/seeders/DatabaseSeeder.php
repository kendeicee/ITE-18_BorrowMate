<?php

namespace Database\Seeders;

use App\Models\Borrower;
use App\Models\Owner;
use App\Models\Category;
use App\Models\Item;
use App\Models\RequestItem;
use App\Models\RequestedUnlistedItem;
use App\Models\Bidding;
use App\Models\Payment;
use App\Models\Message;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // Borrowers (50)
        $borrowers = Borrower::factory()->count(50)->create();
        $borrowerIds = $borrowers->pluck('borrower_id');

        // Owners (50)
        $owners = Owner::factory()->count(50)->create();
        $ownerIds = $owners->pluck('owner_id');

        // Seed standard categories
        $this->call(CategorySeeder::class);
        $categoryIds = Category::pluck('category_id');

        // Items (50) - assign random owner and category
        $items = Item::factory()
            ->count(50)
            ->state(function () use ($ownerIds, $categoryIds) {
                return [
                    'owner_id' => $ownerIds->random(),
                    'category_id' => $categoryIds->random(),
                ];
            })
            ->create();
        $itemIds = $items->pluck('item_id');

        // Requests (50) - random borrower and item
        $requests = RequestItem::factory()
            ->count(50)
            ->state(function () use ($borrowerIds, $itemIds) {
                $start = now()->addDays(fake()->numberBetween(1, 5))->toDateString();
                $end = now()->addDays(fake()->numberBetween(6, 15))->toDateString();
                return [
                    'borrower_id' => $borrowerIds->random(),
                    'item_id' => $itemIds->random(),
                    'start_date' => $start,
                    'end_date' => $end,
                ];
            })
            ->create();

        // Requested unlisted items (50) - random requester
        $requestedUnlistedItems = RequestedUnlistedItem::factory()
            ->count(50)
            ->state(function () use ($borrowerIds) {
                $start = now()->addDays(fake()->numberBetween(1, 5))->toDateString();
                $end = now()->addDays(fake()->numberBetween(6, 15))->toDateString();
                return [
                    'requester_id' => $borrowerIds->random(),
                    'needed_from' => $start,
                    'needed_until' => $end,
                ];
            })
            ->create();

        // Biddings (50) - random item and bidder
        Bidding::factory()
            ->count(50)
            ->state(function () use ($itemIds, $borrowerIds) {
                return [
                    'item_id' => $itemIds->random(),
                    'bidder_id' => $borrowerIds->random(),
                ];
            })
            ->create();

        // Payments (50) - tie to random requests to ensure owner/borrower consistency
        $requests->take(50)->each(function (RequestItem $req) {
            $item = Item::find($req->item_id);
            if (!$item) {
                return;
            }
            Payment::create([
                'borrower_id' => $req->borrower_id,
                'owner_id' => $item->owner_id,
                'item_id' => $item->item_id,
                'request_id' => $req->request_id,
                'unlisted_request_id' => null,
                'amount' => fake()->randomFloat(2, 20, 400),
                'payment_method' => fake()->randomElement(['Cash','GCash','Online']),
                'payment_status' => fake()->randomElement(['Pending','Completed','Refunded']),
                'date_paid' => now(),
            ]);
        });

        // Messages (50) - random sender/receiver distinct borrowers
        for ($i = 0; $i < 50; $i++) {
            $senderId = $borrowerIds->random();
            $receiverId = $borrowerIds->random();
            if ($receiverId === $senderId && $borrowerIds->count() > 1) {
                $receiverId = $borrowerIds->where('user_id', '!=', $senderId)->random();
            }
            Message::create([
                'sender_id' => $senderId,
                'receiver_id' => $receiverId,
                'content' => fake()->sentence(),
                'sent_at' => now(),
                'is_read' => fake()->boolean(30),
            ]);
        }
    }
}
