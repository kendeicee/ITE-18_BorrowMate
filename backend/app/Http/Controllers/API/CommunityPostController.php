<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\RequestedUnlistedItem;
use App\Models\Item;
use App\Models\Owner;
use App\Models\ItemListingRequest;
use App\Services\SocketService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CommunityPostController extends Controller
{
    protected $socketService;

    public function __construct(SocketService $socketService)
    {
        $this->socketService = $socketService;
    }

    /**
     * Check if owner has an item available for a community post
     */
    public function checkOwnerItem(Request $request, $postId, $ownerId)
    {
        $post = RequestedUnlistedItem::findOrFail($postId);
        $owner = Owner::findOrFail($ownerId);

        // Search for items owned by this owner that match the post's item name
        // Match by item name or description (case-insensitive)
        $itemName = $post->item_name ?? '';
        $items = Item::where('owner_id', $ownerId)
            ->where('status', 'Available');
            
        if (!empty($itemName)) {
            $items = $items->where(function($query) use ($itemName) {
                $query->where('item_name', 'LIKE', '%' . $itemName . '%')
                      ->orWhere('description', 'LIKE', '%' . $itemName . '%');
            });
        }
        
        $items = $items->get();

        return response()->json([
            'has_item' => $items->count() > 0,
            'items' => $items,
            'post' => $post,
            'owner' => $owner,
        ]);
    }

    /**
     * Request owner to list an item for a community post
     */
    public function requestOwnerToListItem(Request $request, $postId, $ownerId)
    {
        $user = $request->user();
        $this->ensureBorrower($user);

        $post = RequestedUnlistedItem::findOrFail($postId);
        $owner = Owner::findOrFail($ownerId);

        // Get borrower_id
        $borrowerId = $this->getBorrowerId($user);
        if (!$borrowerId) {
            return response()->json(['message' => 'Unable to determine borrower ID'], 400);
        }

        // Get borrower info
        $borrower = \App\Models\Borrower::find($borrowerId);
        if (!$borrower) {
            return response()->json(['message' => 'Borrower not found'], 404);
        }

        // Store the request in database (for notification page)
        try {
            ItemListingRequest::firstOrCreate(
                [
                    'post_id' => $postId,
                    'borrower_id' => $borrowerId,
                    'owner_id' => $ownerId,
                ],
                [
                    'post_id' => $postId,
                    'borrower_id' => $borrowerId,
                    'owner_id' => $ownerId,
                ]
            );
        } catch (\Exception $e) {
            \Log::warning('Failed to store item listing request', [
                'error' => $e->getMessage(),
                'post_id' => $postId,
                'borrower_id' => $borrowerId,
                'owner_id' => $ownerId,
            ]);
            // Continue even if storage fails - we still want to send the notification
        }

        // Send notification to owner
        try {
            $itemName = $post->item_name ?? 'the item';
            $borrowerName = $borrower->full_name ?? 'A borrower';
            
            \Log::info('Sending item listing request notification', [
                'post_id' => $postId,
                'owner_id' => $ownerId,
                'borrower_id' => $borrowerId,
                'owner_email' => $owner->email,
            ]);
            
            // Determine which user ID to use for notification
            // Frontend connects with: borrower_id || owner_id || user_id
            // So we need to send to borrower_id if it exists, otherwise owner_id
            $notificationUserIds = [];
            
            // Try to send to owner's borrower account if exists (preferred for users with role_type 'Both')
            $ownerBorrower = \App\Models\Borrower::where('email', $owner->email)->first();
            if ($ownerBorrower) {
                $notificationUserIds[] = (string) $ownerBorrower->borrower_id;
                \Log::info('Found owner borrower account', [
                    'owner_borrower_id' => $ownerBorrower->borrower_id,
                ]);
            }
            
            // Also add owner_id (for owners logged in as owner only)
            $notificationUserIds[] = (string) $owner->owner_id;
            
            // Remove duplicates
            $notificationUserIds = array_unique($notificationUserIds);
            
            \Log::info('Sending notifications to owner', [
                'notification_user_ids' => $notificationUserIds,
                'owner_id' => $owner->owner_id,
                'owner_email' => $owner->email,
            ]);
            
            // Send notification to all possible user IDs (socket server will only send to connected ones)
            $notificationData = [
                'title' => 'Item Listing Request',
                'message' => "{$borrowerName} is interested in your item for: {$itemName}. Please consider listing it.",
                'type' => 'info',
                'post_id' => $postId,
                'owner_id' => $ownerId,
                'borrower_id' => $borrowerId,
                'borrower_name' => $borrowerName,
                'item_name' => $itemName,
                'notification_type' => 'item_listing_request',
                'created_at' => now()->toIso8601String(),
            ];
            
            foreach ($notificationUserIds as $notificationUserId) {
                try {
                    $this->socketService->emitNewNotification($notificationUserId, $notificationData);
                } catch (\Exception $e) {
                    \Log::warning('Failed to send notification to user ID', [
                        'user_id' => $notificationUserId,
                        'error' => $e->getMessage(),
                    ]);
                }
            }
        } catch (\Exception $e) {
            \Log::error('Failed to send item listing request notification', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString()
            ]);
        }

        return response()->json([
            'message' => 'Request sent to owner successfully',
            'post_id' => $postId,
            'owner_id' => $ownerId,
        ]);
    }

    private function ensureBorrower($user): void
    {
        if (!$user) abort(401, 'Unauthorized');
        if (!in_array($user->role_type, ['Borrower', 'Both'])) abort(403, 'Only borrowers can perform this action');
    }

    private function getBorrowerId($user)
    {
        $tableName = $user->getTable() ?? 'unknown';
        if ($tableName === 'borrowers') {
            return $user->getKey();
        } elseif (isset($user->borrower_id)) {
            return $user->borrower_id;
        }
        return null;
    }
}

