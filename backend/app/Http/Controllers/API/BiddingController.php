<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Bidding;
use App\Models\Item;
use App\Models\Borrower;
use App\Models\Owner;
use App\Models\RequestItem;
use App\Services\SocketService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BiddingController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $query = Bidding::with(['item.owner', 'bidder']);

        // Filter by item_id if provided
        if ($request->has('item_id')) {
            $query->where('item_id', $request->item_id);
        }

        // Filter by bidder_id if user wants to see their own biddings
        $userBorrowerIdForFilter = null;
        if ($user) {
            $tableName = $user->getTable() ?? 'unknown';
            if ($tableName === 'borrowers') {
                $userBorrowerIdForFilter = $user->getKey();
            } elseif (isset($user->borrower_id)) {
                $userBorrowerIdForFilter = $user->borrower_id;
            }
        }
        
        if ($request->has('bidder_id') && $user) {
            $query->where('bidder_id', $request->bidder_id);
        } elseif ($request->boolean('my_biddings') && $userBorrowerIdForFilter) {
            $query->where('bidder_id', $userBorrowerIdForFilter);
        }

        // Filter by owner's items
        if ($request->boolean('owner_items') && $user) {
            $ownerId = null;
            $tableName = $user->getTable() ?? 'unknown';
            $userId = $user->getKey();
            
            if ($tableName === 'owners') {
                $ownerId = $userId;
            } elseif ($tableName === 'borrowers' && $user->role_type === 'Both') {
                $owner = Owner::where('email', $user->email)->first();
                if ($owner) {
                    $ownerId = $owner->owner_id;
                }
            }
            
            if ($ownerId) {
                $query->whereHas('item', function ($q) use ($ownerId) {
                    $q->where('owner_id', $ownerId);
                });
            }
        }

        $biddings = $query->orderByDesc('bid_date')->orderByDesc('created_at')->get();
        
        // Process ended biddings and auto-create requests if needed
        $this->processEndedBiddings($biddings);
        
        // Get user's borrower_id
        $userBorrowerId = null;
        if ($user) {
            $tableName = $user->getTable() ?? 'unknown';
            if ($tableName === 'borrowers') {
                $userBorrowerId = $user->getKey(); // borrower_id
            } elseif (isset($user->borrower_id)) {
                $userBorrowerId = $user->borrower_id;
            }
        }
        
        // Add request items and bid status to response
        $biddings->transform(function ($bid) use ($userBorrowerId) {
            // Check if this item has an ended bidding and find the request
            $item = $bid->item;
            if ($item && $item->bid_end_date && now()->greaterThan($item->bid_end_date)) {
                $request = RequestItem::where('item_id', $item->item_id)
                    ->whereIn('request_status', ['Pending', 'Approved', 'Ongoing', 'Returned'])
                    ->first();
                
                if ($request) {
                    // Check if this bid belongs to the winner
                    $bid->bid_won = $request->borrower_id === $bid->bidder_id;
                    // Only include request_item if this is the user's own bid
                    if ($userBorrowerId && $bid->bidder_id === $userBorrowerId) {
                        $bid->request_item = $request;
                    }
                } else {
                    $bid->bid_won = false;
                }
            } else {
                $bid->bid_won = null; // Bidding still active
            }
            
            return $bid;
        });

        return response()->json($biddings);
    }
    
    /**
     * Process ended biddings and auto-create request items for winners
     */
    private function processEndedBiddings($biddings)
    {
        // Group by item_id to process each item once
        $itemsProcessed = [];
        
        foreach ($biddings as $bid) {
            $item = $bid->item;
            if (!$item || isset($itemsProcessed[$item->item_id])) {
                continue;
            }
            
            // Check if bidding has ended
            if ($item->bid_end_date && now()->greaterThan($item->bid_end_date)) {
                // Check if request already exists
                $existingRequest = RequestItem::where('item_id', $item->item_id)
                    ->whereIn('request_status', ['Pending', 'Approved', 'Ongoing', 'Returned'])
                    ->first();
                
                if (!$existingRequest) {
                    // Get the highest bid for this item
                    $winningBid = Bidding::where('item_id', $item->item_id)
                        ->orderByDesc('bid_amount')
                        ->orderByDesc('bid_date')
                        ->first();
                    
                    if ($winningBid) {
                        // Create request item for the winner
                        DB::beginTransaction();
                        try {
                            $request = RequestItem::create([
                                'borrower_id' => $winningBid->bidder_id,
                                'item_id' => $item->item_id,
                                'start_date' => null,
                                'end_date' => null,
                                'request_status' => 'Pending',
                                'date_requested' => now(),
                            ]);
                            
                            // Update item status
                            $item->status = 'Available';
                            $item->save();
                            
                            DB::commit();
                            
                            // Notify winner
                            $socketService = new SocketService();
                            $socketService->emitNewNotification($winningBid->bidder_id, [
                                'title' => 'Bid Won!',
                                'message' => "Congratulations! You won the bidding for {$item->item_name}. A request has been created.",
                                'type' => 'success',
                                'item_id' => $item->item_id,
                                'request_id' => $request->request_id,
                                'notification_type' => 'bid_won',
                                'created_at' => now()->toIso8601String(),
                            ]);
                        } catch (\Exception $e) {
                            DB::rollBack();
                            // Log error but don't fail the request
                            \Log::error('Failed to create request for ended bidding: ' . $e->getMessage());
                        }
                    }
                }
                
                $itemsProcessed[$item->item_id] = true;
            }
        }
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user) abort(401, 'Unauthorized');
        $validated = $request->validate([
            'item_id' => ['required', 'integer', 'exists:items,item_id'],
            'bid_amount' => ['required', 'numeric', 'min:0'],
        ]);
        $item = Item::findOrFail($validated['item_id']);
        
        // Check if user owns this item - handle both regular owners and users with role_type 'Both'
        $userOwnerId = null;
        $tableName = $user->getTable() ?? 'unknown';
        $userId = $user->getKey();
        
        // Detect model type and get owner ID
        if ($tableName === 'owners') {
            $userOwnerId = $userId;
        } elseif ($tableName === 'borrowers') {
            // If user has role_type Both, try to find their owner_id by email
            if ($user->role_type === 'Both' && $user->email) {
                $owner = \App\Models\Owner::where('email', $user->email)->first();
                if ($owner) {
                    $userOwnerId = $owner->owner_id;
                }
            }
        }
        
        // Fallback: check if user has owner_id property directly
        if (!$userOwnerId && isset($user->owner_id)) {
            $userOwnerId = $user->owner_id;
        }
        
        // Prevent users from bidding on their own items
        if ($item->owner_id == $userOwnerId) {
            return response()->json([
                'message' => 'You cannot bid on your own item. Please use a different account or switch to the owner portal to manage this bidding.',
                'error_type' => 'own_item'
            ], 422);
        }
        // Check if item is still open for bidding
        if ($item->status !== 'Under Bidding' && $item->status !== 'Bidding') {
            return response()->json(['message' => 'This item is not open for bidding'], 422);
        }

        // Check if bidding has ended
        if ($item->bid_end_date && now()->greaterThan($item->bid_end_date)) {
            return response()->json(['message' => 'Bidding has ended for this item'], 422);
        }

        // Get current highest bid
        $currentHighestBid = Bidding::where('item_id', $validated['item_id'])
            ->orderByDesc('bid_amount')
            ->orderByDesc('created_at')
            ->first();

        // Validate bid amount
        if ($item->min_bid_price !== null && $validated['bid_amount'] < $item->min_bid_price) {
            return response()->json(['message' => 'Bid below minimum price'], 422);
        }

        // Check if bid meets minimum increment
        if ($currentHighestBid) {
            $minRequiredBid = $currentHighestBid->bid_amount + ($item->bid_increment ?? 50);
            if ($validated['bid_amount'] < $minRequiredBid) {
                return response()->json([
                    'message' => "Minimum bid is ₱" . number_format($minRequiredBid, 2),
                    'min_bid' => $minRequiredBid
                ], 422);
            }
        }

        // Create the bid
        $bid = Bidding::create([
            'item_id' => $validated['item_id'],
            'bidder_id' => $user->borrower_id,
            'bid_amount' => $validated['bid_amount'],
            'bid_date' => now(),
        ]);

        $bid = $bid->load(['item.owner', 'bidder']);
        $socketService = new SocketService();

        // Notify owner about new bid
        $owner = $item->owner;
        if ($owner) {
            // Send notification to owner's borrower account (if exists) - for users with role_type 'Both'
            $ownerBorrower = Borrower::where('email', $owner->email)->first();
            if ($ownerBorrower) {
                $socketService->emitNewNotification($ownerBorrower->borrower_id, [
                    'title' => 'New Bid Received',
                    'message' => "{$user->full_name} placed a bid of ₱" . number_format($validated['bid_amount'], 2) . " on {$item->item_name}",
                    'type' => 'info',
                    'item_id' => $item->item_id,
                    'bid_id' => $bid->bid_id,
                    'notification_type' => 'new_bid',
                    'created_at' => now()->toIso8601String(),
                ]);
            }
            
            // Also send notification to owner_id directly (for owners logged in as owner)
            // The socket server uses borrower_id || owner_id || user_id for connection
            $socketService->emitNewNotification($owner->owner_id, [
                'title' => 'New Bid Received',
                'message' => "{$user->full_name} placed a bid of ₱" . number_format($validated['bid_amount'], 2) . " on {$item->item_name}",
                'type' => 'info',
                'item_id' => $item->item_id,
                'bid_id' => $bid->bid_id,
                'notification_type' => 'new_bid',
                'created_at' => now()->toIso8601String(),
                ]);
        }

        // Notify previous bidders that they've been outbid (excluding the current bidder)
        // Get all unique bidders for this item (excluding current bidder)
        $allBidders = Bidding::where('item_id', $validated['item_id'])
                ->where('bidder_id', '!=', $user->borrower_id)
            ->select('bidder_id')
            ->distinct()
                ->get();

        foreach ($allBidders as $bidderRecord) {
            // Get the highest bid for this bidder
            $bidderHighestBid = Bidding::where('item_id', $validated['item_id'])
                ->where('bidder_id', $bidderRecord->bidder_id)
                ->max('bid_amount');
            
                // Only notify if this bidder's highest bid is now lower than the new bid
            if ($bidderHighestBid && $bidderHighestBid < $validated['bid_amount']) {
                $socketService->emitNewNotification($bidderRecord->bidder_id, [
                        'title' => 'You\'ve Been Outbid',
                    'message' => "Someone placed a higher bid of ₱" . number_format($validated['bid_amount'], 2) . " on {$item->item_name}. Your highest bid was ₱" . number_format($bidderHighestBid, 2),
                        'type' => 'warning',
                        'item_id' => $item->item_id,
                        'bid_id' => $bid->bid_id,
                    'notification_type' => 'outbid',
                    'created_at' => now()->toIso8601String(),
                    ]);
            }
        }

        return response()->json($bid, 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $bid = Bidding::with(['item', 'bidder'])->findOrFail($id);
        return response()->json($bid);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $user = $request->user();
        $bid = Bidding::findOrFail($id);
        if ($bid->bidder_id !== ($user->borrower_id ?? null)) return response()->json(['message' => 'Forbidden'], 403);
        $validated = $request->validate([
            'bid_amount' => ['required', 'numeric', 'min:0'],
        ]);
        $bid->update($validated);
        return response()->json($bid);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $user = request()->user();
        $bid = Bidding::findOrFail($id);
        if ($bid->bidder_id !== ($user->borrower_id ?? null)) return response()->json(['message' => 'Forbidden'], 403);
        $bid->delete();
        return response()->json(['message' => 'Deleted']);
    }
}
