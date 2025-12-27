<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Item;
use App\Models\Bidding;
use App\Models\Borrower;
use App\Models\Owner;
use App\Services\SocketService;
use Carbon\Carbon;

class CheckBiddingEndingSoon extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'bidding:check-ending-soon';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Check for biddings ending within 1 hour and send notifications';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $socketService = new SocketService();
        $now = now();
        $oneHourLater = $now->copy()->addHour();
        
        // Find items ending within the next hour
        $itemsEndingSoon = Item::where('status', 'Bidding')
            ->whereNotNull('bid_end_date')
            ->whereBetween('bid_end_date', [$now, $oneHourLater])
            ->with('owner')
            ->get();
        
        foreach ($itemsEndingSoon as $item) {
            // Notify owner
            if ($item->owner && $item->owner->email) {
                $ownerBorrower = Borrower::where('email', $item->owner->email)->first();
                if ($ownerBorrower) {
                    $socketService->emitNewNotification($ownerBorrower->borrower_id, [
                        'title' => 'Bidding Ending Soon',
                        'message' => "Bidding for {$item->item_name} ends in less than 1 hour!",
                        'type' => 'warning',
                        'item_id' => $item->item_id,
                        'notification_type' => 'bidding_ending_soon',
                        'created_at' => now()->toIso8601String(),
                    ]);
                }
            }
            
            // Notify all bidders who have placed bids
            $bidders = Bidding::where('item_id', $item->item_id)
                ->distinct()
                ->pluck('bidder_id')
                ->toArray();
            
            foreach ($bidders as $bidderId) {
                $bidder = Borrower::find($bidderId);
                if ($bidder) {
                    $socketService->emitNewNotification($bidderId, [
                        'title' => 'Bidding Ending Soon',
                        'message' => "Bidding for {$item->item_name} ends in less than 1 hour!",
                        'type' => 'warning',
                        'item_id' => $item->item_id,
                        'notification_type' => 'bidding_ending_soon',
                        'created_at' => now()->toIso8601String(),
                    ]);
                }
            }
        }
        
        $this->info('Checked for biddings ending soon: ' . $itemsEndingSoon->count() . ' items found');
        return 0;
    }
}

