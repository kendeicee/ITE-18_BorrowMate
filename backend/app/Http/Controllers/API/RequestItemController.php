<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\RequestItem;
use App\Models\Item;
use App\Models\Borrower;
use App\Models\Owner;
use App\Services\SocketService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class RequestItemController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json([]);
        }
        
        // Check if we want owner-only or borrower-only requests
        $ownerOnly = filter_var($request->get('owner_only', false), FILTER_VALIDATE_BOOLEAN);
        $borrowerOnly = filter_var($request->get('borrower_only', false), FILTER_VALIDATE_BOOLEAN);
        
        $query = RequestItem::with(['item.owner', 'borrower']);
        
        // Get the user's IDs based on their model type
        $borrowerId = null;
        $ownerId = null;
        $tableName = $user->getTable() ?? 'unknown';
        $userId = $user->getKey();
        
        // Detect model type and get IDs
        if ($tableName === 'borrowers') {
            $borrowerId = $userId;
            // If user has role_type Both, try to find their owner_id by email
            if ($user->role_type === 'Both') {
                $owner = Owner::where('email', $user->email)->first();
                if ($owner) {
                    $ownerId = $owner->owner_id;
                }
            }
        } elseif ($tableName === 'owners') {
            $ownerId = $userId;
            // If user has role_type Both, try to find their borrower_id by email
            if ($user->role_type === 'Both') {
                $borrower = Borrower::where('email', $user->email)->first();
                if ($borrower) {
                    $borrowerId = $borrower->borrower_id;
                }
            }
        }
        
        // If owner_only is requested, only show requests for items the user owns
        if ($ownerOnly && $ownerId) {
            $query->whereHas('item', function ($itemQuery) use ($ownerId) {
                $itemQuery->where('owner_id', $ownerId);
            });
            return response()->json($query->get());
        }
        
        // If borrower_only is requested, only show requests the user made as borrower
        if ($borrowerOnly && $borrowerId) {
            $query->where('borrower_id', $borrowerId);
            return response()->json($query->get());
        }
        
        // Build conditions for requests the user should see (default behavior)
        $conditions = [];
        
        // Borrowers see their own requests
        if (in_array($user->role_type, ['Borrower', 'Both']) && $borrowerId) {
            $conditions[] = function($q) use ($borrowerId) {
                $q->where('borrower_id', $borrowerId);
            };
        }
        
        // Owners see requests for items they own
        if (in_array($user->role_type, ['Owner', 'Both']) && $ownerId) {
            $conditions[] = function($q) use ($ownerId) {
                $q->whereHas('item', function ($itemQuery) use ($ownerId) {
                    $itemQuery->where('owner_id', $ownerId);
                });
            };
        }
        
        if (count($conditions) === 0) {
            return response()->json([]);
        }
        
        $query->where(function ($q) use ($conditions) {
            foreach ($conditions as $index => $condition) {
                if ($index === 0) {
                    $condition($q);
                } else {
                    $q->orWhere(function($subQ) use ($condition) {
                        $condition($subQ);
                    });
                }
            }
        });
        
        $results = $query->get();
        return response()->json($results);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $user = $request->user();
        $this->ensureBorrower($user);
        $validated = $request->validate([
            'item_id' => ['required', 'integer', 'exists:items,item_id'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'community_post_id' => ['nullable', 'integer', 'exists:requested_unlisted_items,unlisted_request_id'],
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
                $owner = Owner::where('email', $user->email)->first();
                if ($owner) {
                    $userOwnerId = $owner->owner_id;
                }
            }
        }
        
        // Fallback: check if user has owner_id property directly
        if (!$userOwnerId && isset($user->owner_id)) {
            $userOwnerId = $user->owner_id;
        }
        
        // Prevent users from borrowing their own items
        if ($item->owner_id == $userOwnerId) {
            return response()->json([
                'message' => 'You cannot borrow your own item. Please use a different account or switch to the owner portal to manage this item.',
                'error_type' => 'own_item'
            ], 422);
        }

        // Get borrower_id
        $borrowerId = null;
        $tableName = $user->getTable() ?? 'unknown';
        if ($tableName === 'borrowers') {
            $borrowerId = $user->getKey();
        } elseif (isset($user->borrower_id)) {
            $borrowerId = $user->borrower_id;
        }

        if (!$borrowerId) {
            return response()->json(['message' => 'Unable to determine borrower ID'], 400);
        }

        // All requests start as Pending (including free items - owner must approve)
        $requestItem = RequestItem::create([
            'borrower_id' => $borrowerId,
            'item_id' => $validated['item_id'],
            'start_date' => $validated['start_date'],
            'end_date' => $validated['end_date'],
            'request_status' => 'Pending',
            'date_requested' => now(), // Explicitly set the request date to current time
            'community_post_id' => $validated['community_post_id'] ?? null,
        ]);

        $requestItem->load(['item', 'item.owner']);

        $socketService = new SocketService();
        
        // Notify owner via socket
        // IMPORTANT: Socket connection logic in frontend: borrower_id || owner_id || user_id
        // If owner logs in as 'owner', they connect with owner_id
        // If owner has role_type 'Both', they may connect with borrower_id
        // We need to try both IDs to ensure notification is received
        $owner = Owner::find($item->owner_id);
        if ($owner && $owner->email) {
            $ownerBorrower = Borrower::where('email', $owner->email)->first();
            $notificationUserIds = [];
            
            // Always try borrower_id first if it exists (for role_type 'Both')
            if ($ownerBorrower) {
                $notificationUserIds[] = $ownerBorrower->borrower_id;
            }
            
            // Also try owner_id (for Owner-only users or as fallback)
            // Socket connects with borrower_id || owner_id, so we need to try both
            $notificationUserIds[] = $owner->owner_id;
            
            // Remove duplicates
            $notificationUserIds = array_unique($notificationUserIds);
            
            // Send notification to all possible user IDs (borrower_id and/or owner_id)
            // The socket server will only send to IDs that are actually connected
            $timestamp = $requestItem->date_requested ? $requestItem->date_requested : now();
            $notificationData = [
                    'title' => "New borrow request for {$item->item_name}",
                    'message' => "{$requestItem->borrower->full_name} wants to borrow {$item->item_name}",
                    'type' => 'warning',
                    'request_id' => $requestItem->request_id,
                    'notification_type' => 'borrow_request',
                'created_at' => $timestamp->toIso8601String(),
            ];
            
            Log::info('Sending borrow request notification', [
                'owner_id' => $owner->owner_id,
                'owner_email' => $owner->email,
                'owner_has_borrower' => $ownerBorrower ? 'yes' : 'no',
                'owner_borrower_id' => $ownerBorrower ? $ownerBorrower->borrower_id : null,
                'notification_user_ids' => $notificationUserIds,
                'item_name' => $item->item_name,
            ]);
            
            // Try sending to each user ID - socket server will only send to connected ones
            foreach ($notificationUserIds as $notificationUserId) {
                try {
                    $result = $socketService->emitNewNotification($notificationUserId, $notificationData);
                    Log::info('Notification emit attempt', [
                        'notification_user_id' => $notificationUserId,
                        'result' => $result ? json_encode($result) : 'null',
                    ]);
                } catch (\Exception $e) {
                    Log::error('Failed to emit notification', [
                        'notification_user_id' => $notificationUserId,
                        'error' => $e->getMessage(),
                ]);
                }
            }
        }

        return response()->json($requestItem, 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $requestItem = RequestItem::with(['item'])->findOrFail($id);
        return response()->json($requestItem);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $user = $request->user();
        $requestItem = RequestItem::with('item')->findOrFail($id);

        $validated = $request->validate([
            'request_status' => ['sometimes', 'in:Pending,Approved,Rejected,Ongoing,Returned,Completed'],
            'borrower_rating' => ['sometimes', 'integer', 'between:1,5'],
            'owner_rating' => ['sometimes', 'integer', 'between:1,5'],
            'feedback_comment' => ['nullable', 'string'],
            'pickup_instructions' => ['nullable', 'string'],
        ]);

        // Only owners can update request status
        if (isset($validated['request_status'])) {
            $canUpdateStatus = false;
                $userOwnerId = null;
                $tableName = $user->getTable() ?? 'unknown';
                $userId = $user->getKey();
                
                // Detect model type and get owner ID
                if ($tableName === 'owners') {
                    $userOwnerId = $userId;
                } elseif ($tableName === 'borrowers') {
                    // If user has role_type Both, try to find their owner_id by email
                    if ($user->role_type === 'Both') {
                        $owner = Owner::where('email', $user->email)->first();
                        if ($owner) {
                            $userOwnerId = $owner->owner_id;
                        }
                    }
                }
                
                // Fallback: check if user has owner_id property directly
                if (!$userOwnerId && isset($user->owner_id)) {
                    $userOwnerId = $user->owner_id;
                }
                
            $isOwner = $userOwnerId && $requestItem->item->owner_id === $userOwnerId;
            
            if (!$isOwner) {
                return response()->json(['message' => 'Forbidden: Only the item owner can update request status'], 403);
                }
            
            // Check valid status transitions for owners
            // Owner can approve/reject from Pending
            if (in_array($validated['request_status'], ['Approved', 'Rejected']) && 
                $requestItem->request_status === 'Pending') {
                $canUpdateStatus = true;
            }
            // Owner can mark Ongoing (picked up) if status is Approved
            elseif ($validated['request_status'] === 'Ongoing' && $requestItem->request_status === 'Approved') {
                $canUpdateStatus = true;
            }
            // Owner can mark Returned if status is Ongoing
            elseif ($validated['request_status'] === 'Returned' && $requestItem->request_status === 'Ongoing') {
                $canUpdateStatus = true;
            }
            // Owner can mark Completed if status is Returned
            elseif ($validated['request_status'] === 'Completed' && $requestItem->request_status === 'Returned') {
                $canUpdateStatus = true;
            }
            
            if (!$canUpdateStatus) {
                return response()->json(['message' => 'Forbidden: Invalid status transition'], 403);
            }
        }

        // Owners can set borrower_rating, borrowers can set owner_rating
        if (isset($validated['borrower_rating']) || isset($validated['owner_rating']) || isset($validated['feedback_comment'])) {
            $tableName = $user->getTable() ?? 'unknown';
            $userId = $user->getKey();
            
            // Owner setting borrower_rating
            if (isset($validated['borrower_rating'])) {
                $userOwnerId = null;
                if ($tableName === 'owners') {
                    $userOwnerId = $userId;
                } elseif ($tableName === 'borrowers' && $user->role_type === 'Both') {
                    $owner = Owner::where('email', $user->email)->first();
                    if ($owner) {
                        $userOwnerId = $owner->owner_id;
                    }
                }
                
                if (!$userOwnerId || $requestItem->item->owner_id !== $userOwnerId) {
                    return response()->json(['message' => 'Forbidden: Only the owner can rate the borrower'], 403);
                }
            }
            
            // Borrower setting owner_rating
            if (isset($validated['owner_rating'])) {
                $userBorrowerId = null;
                if ($tableName === 'borrowers') {
                    $userBorrowerId = $userId;
                } elseif ($tableName === 'owners' && $user->role_type === 'Both') {
                    $borrower = Borrower::where('email', $user->email)->first();
                    if ($borrower) {
                        $userBorrowerId = $borrower->borrower_id;
                    }
                }
                
                if (!$userBorrowerId || $requestItem->borrower_id !== $userBorrowerId) {
                    return response()->json(['message' => 'Forbidden: Only the borrower can rate the owner'], 403);
                }
            }
            
            // Feedback can be set by either owner or borrower (for now, same logic as ratings)
            if (isset($validated['feedback_comment'])) {
                // Allow if either owner or borrower
                $userOwnerId = null;
                $userBorrowerId = null;
                
                if ($tableName === 'owners') {
                    $userOwnerId = $userId;
                } elseif ($tableName === 'borrowers') {
                    $userBorrowerId = $userId;
                    if ($user->role_type === 'Both') {
                        $owner = Owner::where('email', $user->email)->first();
                        if ($owner) {
                            $userOwnerId = $owner->owner_id;
                        }
                    }
                }
                
                $isOwner = $userOwnerId && $requestItem->item->owner_id === $userOwnerId;
                $isBorrower = $userBorrowerId && $requestItem->borrower_id === $userBorrowerId;
                
                if (!$isOwner && !$isBorrower) {
                    return response()->json(['message' => 'Forbidden: Only the owner or borrower can provide feedback'], 403);
                }
            }
        }

        $oldStatus = $requestItem->request_status;
        
        // If marking as Returned, automatically refund deposit payments
        if (isset($validated['request_status']) && $validated['request_status'] === 'Returned' && $oldStatus !== 'Returned') {
            $depositPayments = \App\Models\Payment::where('request_id', $requestItem->request_id)
                ->where('payment_type', 'deposit')
                ->where('payment_status', 'Completed')
                ->get();
            
            foreach ($depositPayments as $depositPayment) {
                $depositPayment->update([
                    'payment_status' => 'Refunded',
                    'date_paid' => now()
                ]);
            }
        }
        
        $requestItem->update($validated);
        $requestItem = $requestItem->fresh()->load(['item', 'borrower']);
        
        // Auto-complete transaction if both ratings exist and status is Returned
        $wasJustCompleted = false;
        if ($requestItem->request_status === 'Returned' && 
            $requestItem->borrower_rating && 
            $requestItem->owner_rating) {
            $requestItem->update(['request_status' => 'Completed']);
            $requestItem = $requestItem->fresh()->load(['item', 'borrower']);
            $wasJustCompleted = true;
        }
        
        // Update scores when transaction is completed
        if ($requestItem->request_status === 'Completed' && ($oldStatus !== 'Completed' || $wasJustCompleted)) {
            $this->updateOwnerScores($requestItem);
            $this->updateBorrowerScores($requestItem);
        }

        $socketService = new SocketService();

        // If a request is approved, reject all other pending requests for the same item
        if (isset($validated['request_status']) && $validated['request_status'] === 'Approved' && $oldStatus !== 'Approved') {
            $otherPendingRequests = RequestItem::where('item_id', $requestItem->item_id)
                ->where('request_id', '!=', $requestItem->request_id)
                ->where('request_status', 'Pending')
                ->with('borrower')
                ->get();

            foreach ($otherPendingRequests as $otherRequest) {
                $otherRequest->update(['request_status' => 'Rejected']);
                
                // Notify the borrower whose request was rejected
                $socketService->emitNewNotification($otherRequest->borrower_id, [
                    'title' => "Request Rejected",
                    'message' => "Your request for {$requestItem->item->item_name} has been rejected because another request was approved.",
                    'type' => 'error',
                    'request_id' => $otherRequest->request_id,
                    'notification_type' => 'request_rejected',
                    'created_at' => now()->toIso8601String(),
                ]);
            }
        }

        // If status changed, notify the borrower
        if (isset($validated['request_status']) && $oldStatus !== $validated['request_status']) {
            $statusMessages = [
                'Approved' => "Your request for {$requestItem->item->item_name} has been approved!",
                'Rejected' => "Your request for {$requestItem->item->item_name} has been rejected.",
                'Ongoing' => "The owner has marked {$requestItem->item->item_name} as picked up.",
                'Returned' => "The owner has marked {$requestItem->item->item_name} as returned. Your deposit has been refunded.",
                'Completed' => "Transaction completed for {$requestItem->item->item_name}.",
            ];
            
            $notificationTypes = [
                'Approved' => 'request_approved',
                'Rejected' => 'request_rejected',
                'Ongoing' => 'request_picked_up',
                'Returned' => 'request_returned',
                'Completed' => 'request_completed',
            ];
            
            if (isset($statusMessages[$validated['request_status']])) {
                $socketService->emitNewNotification($requestItem->borrower_id, [
                    'title' => "Request {$validated['request_status']}",
                    'message' => $statusMessages[$validated['request_status']],
                    'type' => $validated['request_status'] === 'Approved' || $validated['request_status'] === 'Completed' ? 'success' : ($validated['request_status'] === 'Rejected' ? 'error' : 'info'),
                    'request_id' => $requestItem->request_id,
                    'notification_type' => $notificationTypes[$validated['request_status']] ?? 'request_update',
                    'created_at' => now()->toIso8601String(),
                ]);
            }
        }

        return response()->json($requestItem);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $user = request()->user();
        $requestItem = RequestItem::with('item')->findOrFail($id);
        
        $userBorrowerId = null;
        $userOwnerId = null;
        if (method_exists($user, 'getKey')) {
            if ($user->getTable() === 'borrowers') {
                $userBorrowerId = $user->getKey();
            } elseif ($user->getTable() === 'owners') {
                $userOwnerId = $user->getKey();
            }
        }
        if (isset($user->borrower_id)) {
            $userBorrowerId = $user->borrower_id;
        }
        if (isset($user->owner_id)) {
            $userOwnerId = $user->owner_id;
        }
        
        if (!$user || ($requestItem->borrower_id !== $userBorrowerId && $requestItem->item->owner_id !== $userOwnerId)) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        $requestItem->delete();
        return response()->json(['message' => 'Deleted']);
    }

    private function ensureBorrower($user): void
    {
        if (!$user) {
            abort(401, 'Unauthorized');
        }
        if (!in_array($user->role_type, ['Borrower', 'Both'])) {
            abort(403, 'Only borrowers can perform this action');
        }
    }
    
    /**
     * Update owner scores (average_rating, total_ratings_count, lending_history_score, trust_score, reputation_level)
     */
    private function updateOwnerScores(RequestItem $requestItem)
    {
        if (!$requestItem->item || !$requestItem->item->owner_id || !$requestItem->owner_rating) {
            return;
        }
        
        $owner = Owner::find($requestItem->item->owner_id);
        if (!$owner) {
            return;
        }
        
        // Update average rating
        $currentTotalRatings = $owner->total_ratings_count ?? 0;
        $currentAverageRating = $owner->average_rating ?? 0.0;
        
        // Calculate new average: (old_total * old_average + new_rating) / (old_total + 1)
        $newTotalRatings = $currentTotalRatings + 1;
        $newRating = (float) $requestItem->owner_rating;
        $newAverageRating = (($currentAverageRating * $currentTotalRatings) + $newRating) / $newTotalRatings;
        
        // Update lending_history_score based on average rating (0-5 rating scale -> 0-100 score)
        // Higher average rating = higher lending_history_score
        $newLendingHistoryScore = min(100, max(0, ($newAverageRating / 5.0) * 100));
        
        // Update trust_score based on lending_history_score and average rating
        // Trust score is a weighted combination of lending_history_score and average_rating
        $trustScoreWeight = 0.7; // 70% weight on lending history
        $ratingWeight = 0.3; // 30% weight on current rating
        $newTrustScore = min(100, max(0, 
            ($newLendingHistoryScore * $trustScoreWeight) + 
            (($newAverageRating / 5.0) * 100 * $ratingWeight)
        ));
        
        // Update reputation_level based on trust_score
        $reputationLevel = $this->calculateReputationLevel($newTrustScore);
        
        $owner->update([
            'average_rating' => round($newAverageRating, 2),
            'total_ratings_count' => $newTotalRatings,
            'lending_history_score' => (int) round($newLendingHistoryScore),
            'trust_score' => (int) round($newTrustScore),
            'reputation_level' => $reputationLevel,
        ]);
    }
    
    /**
     * Update borrower scores (trust_score, borrowing_history_score, reputation_level, total_borrows_count)
     */
    private function updateBorrowerScores(RequestItem $requestItem)
    {
        if (!$requestItem->borrower_id || !$requestItem->borrower_rating) {
            return;
        }
        
        $borrower = Borrower::find($requestItem->borrower_id);
        if (!$borrower) {
            return;
        }
        
        // Update total_borrows_count
        $newTotalBorrowsCount = ($borrower->total_borrows_count ?? 0) + 1;
        
        // Calculate new borrowing_history_score based on borrower_rating
        // Get all completed requests for this borrower to calculate average (including current request)
        $completedRequests = RequestItem::where('borrower_id', $borrower->borrower_id)
            ->where('request_status', 'Completed')
            ->whereNotNull('borrower_rating')
            ->get();
        
        // Calculate average rating from all completed requests (this includes the current one)
        $totalRatings = $completedRequests->count();
        $sumRatings = $completedRequests->sum('borrower_rating');
        $averageBorrowerRating = $totalRatings > 0 ? ($sumRatings / $totalRatings) : (float) $requestItem->borrower_rating;
        
        // Convert average rating (0-5) to borrowing_history_score (0-100)
        $newBorrowingHistoryScore = min(100, max(0, ($averageBorrowerRating / 5.0) * 100));
        
        // Update trust_score based on borrowing_history_score
        // Trust score directly correlates with borrowing history score
        $newTrustScore = min(100, max(0, $newBorrowingHistoryScore));
        
        // Update reputation_level based on trust_score
        $reputationLevel = $this->calculateReputationLevel($newTrustScore);
        
        $borrower->update([
            'total_borrows_count' => $newTotalBorrowsCount,
            'borrowing_history_score' => (int) round($newBorrowingHistoryScore),
            'trust_score' => (int) round($newTrustScore),
            'reputation_level' => $reputationLevel,
        ]);
    }
    
    /**
     * Calculate reputation level based on trust score
     */
    private function calculateReputationLevel(float $trustScore): string
    {
        if ($trustScore >= 90) {
            return 'Platinum';
        } elseif ($trustScore >= 75) {
            return 'Gold';
        } elseif ($trustScore >= 60) {
            return 'Silver';
        } else {
            return 'Bronze';
        }
    }
}
