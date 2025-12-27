<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Item;
use App\Models\ItemListingRequest;
use App\Models\RequestedUnlistedItem;
use App\Services\SocketService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class ItemController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $query = Item::with(['owner', 'category']);

        // If my_items=true, show all items for the authenticated owner (bypass approved requests filter)
        $myItems = $request->get('my_items', false);
        $user = $request->user();
        
        if ($myItems && $user) {
            // Get owner_id for the authenticated user
            $ownerId = null;
            $tableName = $user->getTable() ?? 'unknown';
            $userId = $user->getKey();
            
            if ($tableName === 'owners') {
                $ownerId = $userId;
            } elseif ($tableName === 'borrowers' && $user->role_type === 'Both') {
                $owner = \App\Models\Owner::where('email', $user->email)->first();
                if ($owner) {
                    $ownerId = $owner->owner_id;
                }
            }
            
            if ($ownerId) {
                // Filter by owner_id and don't exclude approved requests
                $query->where('owner_id', $ownerId);
            } else {
                // If we can't determine owner_id, return empty
                return response()->json([]);
            }
        } else {
            // Exclude items that have approved requests (for public browsing)
            $query->whereDoesntHave('requestItems', function ($q) {
                $q->where('request_status', 'Approved');
            });
        }

        // Filter by category
        if ($request->has('category_id')) {
            $query->where('category_id', $request->category_id);
        }

        // Filter by department
        if ($request->has('department')) {
            $query->whereHas('owner', function ($q) use ($request) {
                $q->where('department', $request->department);
            });
        }

        // Filter by status
        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        // Sort options
        $sort = $request->get('sort', 'newest');
        switch ($sort) {
            case 'trending':
                $query->withCount('requestItems')
                    ->orderByDesc('request_items_count')
                    ->orderByDesc('date_posted');
                break;
            case 'price_low':
                $query->orderBy('rental_fee', 'asc')->orderBy('min_bid_price', 'asc');
                break;
            case 'price_high':
                $query->orderBy('rental_fee', 'desc')->orderBy('min_bid_price', 'desc');
                break;
            case 'name':
                $query->orderBy('item_name', 'asc');
                break;
            case 'newest':
            default:
                $query->orderByDesc('date_posted');
                break;
        }

        // Limit results
        $limit = $request->get('limit');
        if ($limit) {
            $query->limit((int)$limit);
        }

        return response()->json($query->get());
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $user = $request->user();
        $this->ensureOwner($user);

        $validated = $request->validate([
            'category_id' => ['required', 'integer', 'exists:categories,category_id'],
            'item_name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string'],
            'image_url' => ['nullable', 'string'], // Changed from max:255 to allow base64 images
            'status' => ['nullable', 'in:Available,Borrowed,Under Bidding,Unavailable'],
            'rental_fee' => ['nullable', 'numeric'],
            'deposit_fee' => ['nullable', 'numeric'],
            'min_bid_price' => ['nullable', 'numeric'],
            'bid_start_date' => ['nullable', 'date'],
            'bid_end_date' => ['nullable', 'date', 'after:bid_start_date'],
            'bid_increment' => ['nullable', 'numeric', 'min:0'],
            'duration_days' => ['nullable', 'integer'],
            'post_id' => ['nullable', 'integer', 'exists:requested_unlisted_items,unlisted_request_id'],
            'borrower_id' => ['nullable', 'integer', 'exists:borrowers,borrower_id'],
        ]);

        // Get owner_id - properly handle Owner and Borrower models
        $ownerId = null;
        $tableName = $user->getTable() ?? 'unknown';
        $userId = $user->getKey();
        
        if ($tableName === 'owners') {
            $ownerId = $userId;
        } elseif ($tableName === 'borrowers' && $user->role_type === 'Both') {
            // If user is a Borrower with role_type "Both", find their Owner record
            $owner = \App\Models\Owner::where('email', $user->email)->first();
            if ($owner) {
                $ownerId = $owner->owner_id;
            } else {
                return response()->json(['message' => 'Owner record not found for this user'], 400);
            }
        } else {
            return response()->json(['message' => 'Invalid user type for posting items'], 403);
        }
        
        if (!$ownerId) {
            return response()->json(['message' => 'Unable to determine owner_id'], 400);
        }
        
        $item = Item::create(array_merge($validated, [
            'owner_id' => $ownerId,
            'date_posted' => now(),
        ]));

        // If this item was created from a community post listing request, notify borrowers
        if (isset($validated['post_id'])) {
            try {
                $postId = $validated['post_id'];
                $socketService = new SocketService();
                
                // Find all borrowers who requested this listing (from item_listing_requests table)
                $listingRequests = ItemListingRequest::where('post_id', $postId)
                    ->where('owner_id', $ownerId)
                    ->with('borrower')
                    ->get();
                
                // If specific borrower_id was provided, filter to only that borrower
                // Otherwise, notify all borrowers who requested the listing
                if (isset($validated['borrower_id'])) {
                    $listingRequests = $listingRequests->filter(function($request) use ($validated) {
                        return $request->borrower_id == $validated['borrower_id'];
                    });
                }
                
                // Send notifications to each borrower
                foreach ($listingRequests as $listingRequest) {
                    $borrower = $listingRequest->borrower;
                    if ($borrower) {
                        $borrowerId = (string) $borrower->borrower_id;
                        
                        // Get post details for the notification message
                        $post = \App\Models\RequestedUnlistedItem::find($postId);
                        $itemName = $post ? ($post->item_name ?? $item->item_name) : $item->item_name;
                        
                        $notificationData = [
                            'title' => 'Item Listed!',
                            'message' => "An item you requested has been listed: {$item->item_name}",
                            'type' => 'success',
                            'item_id' => $item->item_id,
                            'post_id' => $postId,
                            'notification_type' => 'item_listed',
                            'created_at' => now()->toIso8601String(),
                        ];
                        
                        try {
                            $socketService->emitNewNotification($borrowerId, $notificationData);
                            Log::info('Sent item listed notification to borrower', [
                                'borrower_id' => $borrowerId,
                                'item_id' => $item->item_id,
                                'post_id' => $postId,
                            ]);
                        } catch (\Exception $e) {
                            Log::error('Failed to send item listed notification', [
                                'borrower_id' => $borrowerId,
                                'error' => $e->getMessage(),
                            ]);
                        }
                    }
                }
            } catch (\Exception $e) {
                // Log the error but don't fail the request - item was already created
                Log::error('Error sending item listed notifications', [
                    'item_id' => $item->item_id,
                    'post_id' => $validated['post_id'] ?? null,
                    'error' => $e->getMessage(),
                    'trace' => $e->getTraceAsString(),
                ]);
            }
        }

        return response()->json($item->load(['owner', 'category']), 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $item = Item::with(['owner', 'category'])->findOrFail($id);
        return response()->json($item);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $user = $request->user();
        $this->ensureOwner($user);
        $item = Item::findOrFail($id);
        
        // Get owner_id - properly handle Owner and Borrower models
        $ownerId = null;
        $tableName = $user->getTable() ?? 'unknown';
        $userId = $user->getKey();
        
        if ($tableName === 'owners') {
            $ownerId = $userId;
        } elseif ($tableName === 'borrowers' && $user->role_type === 'Both') {
            $owner = \App\Models\Owner::where('email', $user->email)->first();
            if ($owner) {
                $ownerId = $owner->owner_id;
            }
        }
        
        if (!$ownerId || $item->owner_id !== $ownerId) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        $validated = $request->validate([
            'category_id' => ['sometimes', 'integer', 'exists:categories,category_id'],
            'item_name' => ['sometimes', 'string', 'max:100'],
            'description' => ['nullable', 'string'],
            'image_url' => ['nullable', 'string'], // Changed from max:255 to allow base64 images
            'status' => ['nullable', 'in:Available,Borrowed,Under Bidding,Unavailable'],
            'rental_fee' => ['nullable', 'numeric'],
            'deposit_fee' => ['nullable', 'numeric'],
            'min_bid_price' => ['nullable', 'numeric'],
            'bid_start_date' => ['nullable', 'date'],
            'bid_end_date' => ['nullable', 'date', 'after:bid_start_date'],
            'bid_increment' => ['nullable', 'numeric', 'min:0'],
            'duration_days' => ['nullable', 'integer'],
        ]);
        $item->update($validated);
        return response()->json($item->load(['owner', 'category']));
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $user = request()->user();
        $this->ensureOwner($user);
        $item = Item::findOrFail($id);
        
        // Get owner_id - properly handle Owner and Borrower models
        $ownerId = null;
        $tableName = $user->getTable() ?? 'unknown';
        $userId = $user->getKey();
        
        if ($tableName === 'owners') {
            $ownerId = $userId;
        } elseif ($tableName === 'borrowers' && $user->role_type === 'Both') {
            $owner = \App\Models\Owner::where('email', $user->email)->first();
            if ($owner) {
                $ownerId = $owner->owner_id;
            }
        }
        
        if (!$ownerId || $item->owner_id !== $ownerId) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        $item->delete();
        return response()->json(['message' => 'Deleted']);
    }

    /**
     * Get trending items
     */
    public function trending()
    {
        $trendingItems = Item::with(['owner', 'category'])
            ->whereDoesntHave('requestItems', function ($q) {
                $q->where('request_status', 'Approved');
            })
            ->withCount('requestItems')
            ->where('status', 'Available')
            ->orWhere('status', 'Bidding')
            ->orderByDesc('request_items_count')
            ->orderByDesc('date_posted')
            ->limit(10)
            ->get();

        return response()->json($trendingItems);
    }

    private function ensureOwner($user): void
    {
        if (!$user) {
            abort(401, 'Unauthorized');
        }
        if (!in_array($user->role_type, ['Owner', 'Both'])) {
            abort(403, 'Only owners can perform this action');
        }
    }
}
