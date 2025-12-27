<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use App\Models\Owner;
use App\Models\Borrower;
use App\Models\ItemListingRequest;

class NotificationController extends Controller
{
    /**
     * Get all notifications for the authenticated user
     */
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json([]);
        }
        
        \Log::info('Fetching notifications', [
            'user_id' => $user->getKey(),
            'user_table' => $user->getTable(),
            'role_type' => $user->role_type ?? 'unknown',
        ]);
        
        // Get notifications from various sources
        $notifications = [];

        // Pending requests (for owners)
        if (in_array($user->role_type, ['Owner', 'Both'])) {
            // Get owner_id from user object
            $ownerId = null;
            $userTable = method_exists($user, 'getTable') ? $user->getTable() : null;
            
            // If user is from owners table, get owner_id directly
            if ($userTable === 'owners') {
                $ownerId = method_exists($user, 'getKey') ? $user->getKey() : (isset($user->owner_id) ? $user->owner_id : null);
            }
            // If user is from borrowers table but has role_type 'Both' or 'Owner', find owner by email
            elseif ($userTable === 'borrowers' && isset($user->email)) {
                $owner = Owner::where('email', $user->email)->first();
                if ($owner) {
                    $ownerId = $owner->owner_id;
                }
            }
            // Fallback: try to get owner_id from user object properties
            elseif (isset($user->owner_id)) {
                $ownerId = $user->owner_id;
            } elseif (property_exists($user, 'owner_id')) {
                $ownerId = $user->owner_id;
            } elseif (method_exists($user, 'getKey') && $userTable === 'owners') {
                $ownerId = $user->getKey();
            }
            
            \Log::info('Determined owner_id for notifications', [
                'owner_id' => $ownerId,
                'user_table' => $userTable ?? 'unknown',
                'user_key' => method_exists($user, 'getKey') ? $user->getKey() : 'no getKey method',
                'user_email' => $user->email ?? 'no email',
                'has_owner_id' => isset($user->owner_id) ? 'yes' : 'no',
                'role_type' => $user->role_type ?? 'unknown',
            ]);
            
            if ($ownerId) {
                $pendingRequests = DB::table('request_item')
                    ->join('items', 'request_item.item_id', '=', 'items.item_id')
                    ->join('borrowers', 'request_item.borrower_id', '=', 'borrowers.borrower_id')
                    ->where('items.owner_id', $ownerId)
                    ->where('request_item.request_status', 'Pending')
                    ->select(
                        DB::raw('CONCAT("New borrow request for ", items.item_name) as title'),
                        DB::raw('CONCAT(borrowers.full_name, " wants to borrow ", items.item_name) as message'),
                        'request_item.date_requested as raw_date_requested',
                        DB::raw('"warning" as type'),
                        DB::raw('false as is_read'),
                        'request_item.request_id as notification_id',
                        DB::raw('"borrow_request" as notification_type'),
                        'request_item.request_id as request_id'
                    )
                    ->get();

                // Convert timestamps - ensure we use the exact timestamp from database
                $pendingRequests = $pendingRequests->map(function ($notification) {
                    // Convert stdClass to array
                    $notificationArray = (array) $notification;
                    try {
                        // Parse the timestamp - it's already in database timezone (local)
                        // Format it as ISO 8601 with timezone for frontend to parse correctly
                        $timestamp = Carbon::parse($notificationArray['raw_date_requested']);
                        // Format as ISO 8601 for proper frontend parsing
                        $notificationArray['created_at'] = $timestamp->toIso8601String();
                        unset($notificationArray['raw_date_requested']);
                    } catch (\Exception $e) {
                        // If parsing fails, use current time as fallback
                        $notificationArray['created_at'] = now()->toIso8601String();
                        unset($notificationArray['raw_date_requested']);
                    }
                    // Ensure notification_type is set
                    if (!isset($notificationArray['notification_type'])) {
                        $notificationArray['notification_type'] = 'borrow_request';
                    }
                    return $notificationArray;
                })->toArray();

                $notifications = array_merge($notifications, $pendingRequests);
                
                \Log::info('Pending requests found', [
                    'owner_id' => $ownerId,
                    'count' => count($pendingRequests),
                    'notifications' => $pendingRequests,
                ]);
            }
        }

        // Get borrower_id for borrowers
        $userBorrowerId = null;
        if (in_array($user->role_type, ['Borrower', 'Both'])) {
            $userTable = method_exists($user, 'getTable') ? $user->getTable() : null;
            if ($userTable === 'borrowers') {
                $userBorrowerId = method_exists($user, 'getKey') ? $user->getKey() : (isset($user->borrower_id) ? $user->borrower_id : null);
            } elseif (isset($user->borrower_id)) {
                $userBorrowerId = $user->borrower_id;
            }
        }

        // Post likes notifications (for borrowers)
        if ($userBorrowerId) {
            $postLikes = DB::table('post_likes')
                ->join('requested_unlisted_items', 'post_likes.post_id', '=', 'requested_unlisted_items.unlisted_request_id')
                ->join('owners', 'post_likes.owner_id', '=', 'owners.owner_id')
                ->where('requested_unlisted_items.requester_id', $userBorrowerId)
                ->where('post_likes.created_at', '>', now()->subDays(7)) // Show likes from last 7 days
                ->select(
                    DB::raw('"Post Liked" as title'),
                    DB::raw('CONCAT(owners.full_name, " liked your post: ", requested_unlisted_items.item_name) as message'),
                    'post_likes.created_at as raw_created_at',
                    DB::raw('"info" as type'),
                    DB::raw('false as is_read'),
                    DB::raw('CONCAT("post_like_", post_likes.like_id) as notification_id'),
                    DB::raw('"post_liked" as notification_type'),
                    'post_likes.post_id as post_id',
                    'post_likes.owner_id as owner_id'
                )
                ->get();

            $postLikes = $postLikes->map(function ($notification) {
                $notificationArray = (array) $notification;
                try {
                    $timestamp = Carbon::parse($notificationArray['raw_created_at']);
                    $notificationArray['created_at'] = $timestamp->toIso8601String();
                    unset($notificationArray['raw_created_at']);
                } catch (\Exception $e) {
                    $notificationArray['created_at'] = now()->toIso8601String();
                    unset($notificationArray['raw_created_at']);
                }
                return $notificationArray;
            })->toArray();

            $notifications = array_merge($notifications, $postLikes);
        }

        // Post comments notifications (for borrowers)
        if ($userBorrowerId) {
            $postComments = DB::table('post_comments')
                ->join('requested_unlisted_items', 'post_comments.post_id', '=', 'requested_unlisted_items.unlisted_request_id')
                ->join('owners', 'post_comments.owner_id', '=', 'owners.owner_id')
                ->where('requested_unlisted_items.requester_id', $userBorrowerId)
                ->where('post_comments.created_at', '>', now()->subDays(7)) // Show comments from last 7 days
                ->select(
                    DB::raw('"Post Commented" as title'),
                    DB::raw('CONCAT(owners.full_name, " commented on your post: ", requested_unlisted_items.item_name) as message'),
                    'post_comments.created_at as raw_created_at',
                    DB::raw('"info" as type'),
                    DB::raw('false as is_read'),
                    DB::raw('CONCAT("post_comment_", post_comments.comment_id) as notification_id'),
                    DB::raw('"post_commented" as notification_type'),
                    'post_comments.post_id as post_id',
                    'post_comments.comment_id as comment_id',
                    'post_comments.owner_id as owner_id'
                )
                ->get();

            $postComments = $postComments->map(function ($notification) {
                $notificationArray = (array) $notification;
                try {
                    $timestamp = Carbon::parse($notificationArray['raw_created_at']);
                    $notificationArray['created_at'] = $timestamp->toIso8601String();
                    unset($notificationArray['raw_created_at']);
                } catch (\Exception $e) {
                    $notificationArray['created_at'] = now()->toIso8601String();
                    unset($notificationArray['raw_created_at']);
                }
                return $notificationArray;
            })->toArray();

            $notifications = array_merge($notifications, $postComments);
        }

        // Item listing requests (for owners)
        if (in_array($user->role_type, ['Owner', 'Both'])) {
            $ownerId = null;
            $userTable = method_exists($user, 'getTable') ? $user->getTable() : null;
            
            if ($userTable === 'owners') {
                $ownerId = method_exists($user, 'getKey') ? $user->getKey() : (isset($user->owner_id) ? $user->owner_id : null);
            } elseif ($userTable === 'borrowers' && isset($user->email)) {
                $owner = Owner::where('email', $user->email)->first();
                if ($owner) {
                    $ownerId = $owner->owner_id;
                }
            } elseif (isset($user->owner_id)) {
                $ownerId = $user->owner_id;
            }
            
            if ($ownerId) {
                $itemListingRequests = DB::table('item_listing_requests')
                    ->join('requested_unlisted_items', 'item_listing_requests.post_id', '=', 'requested_unlisted_items.unlisted_request_id')
                    ->join('borrowers', 'item_listing_requests.borrower_id', '=', 'borrowers.borrower_id')
                    ->where('item_listing_requests.owner_id', $ownerId)
                    ->where('item_listing_requests.created_at', '>', now()->subDays(7)) // Show requests from last 7 days
                    ->select(
                        DB::raw('"Item Listing Request" as title'),
                        DB::raw('CONCAT(borrowers.full_name, " is interested in your item for: ", requested_unlisted_items.item_name, ". Please consider listing it.") as message'),
                        'item_listing_requests.created_at as raw_created_at',
                        DB::raw('"info" as type'),
                        DB::raw('false as is_read'),
                        DB::raw('CONCAT("item_listing_request_", item_listing_requests.request_id) as notification_id'),
                        DB::raw('"item_listing_request" as notification_type'),
                        'item_listing_requests.post_id as post_id',
                        'item_listing_requests.borrower_id as borrower_id',
                        'item_listing_requests.owner_id as owner_id'
                    )
                    ->get();

                $itemListingRequests = $itemListingRequests->map(function ($notification) {
                    $notificationArray = (array) $notification;
                    try {
                        $timestamp = Carbon::parse($notificationArray['raw_created_at']);
                        $notificationArray['created_at'] = $timestamp->toIso8601String();
                        unset($notificationArray['raw_created_at']);
                    } catch (\Exception $e) {
                        $notificationArray['created_at'] = now()->toIso8601String();
                        unset($notificationArray['raw_created_at']);
                    }
                    return $notificationArray;
                })->toArray();

                $notifications = array_merge($notifications, $itemListingRequests);
            }
        }

        // Approved requests (for borrowers)
        if ($userBorrowerId) {
            $approvedRequests = DB::table('request_item')
                ->join('items', 'request_item.item_id', '=', 'items.item_id')
                ->where('request_item.borrower_id', $userBorrowerId)
                ->where('request_item.request_status', 'Approved')
                ->where('request_item.updated_at', '>', now()->subDays(7)) // Show approvals from last 7 days
                ->select(
                    DB::raw('CONCAT("Request approved: ", items.item_name) as title'),
                    DB::raw('CONCAT("Your request to borrow ", items.item_name, " has been approved!") as message'),
                    'request_item.updated_at as raw_updated_at',
                    DB::raw('"success" as type'),
                    DB::raw('false as is_read'),
                    DB::raw('CONCAT("req_", request_item.request_id) as notification_id'),
                    'request_item.request_id'
                )
                ->get();

            // Convert timestamps - ensure we use the exact timestamp from database
            $approvedRequests = $approvedRequests->map(function ($notification) {
                // Convert stdClass to array
                $notificationArray = (array) $notification;
                try {
                    // Parse the timestamp - it's already in database timezone (local)
                    // Format it as ISO 8601 with timezone for frontend to parse correctly
                    $timestamp = Carbon::parse($notificationArray['raw_updated_at']);
                    // Format as ISO 8601 for proper frontend parsing
                    $notificationArray['created_at'] = $timestamp->toIso8601String();
                    unset($notificationArray['raw_updated_at']);
                    // Add request_id and notification_type for redirects
                    $notificationArray['request_id'] = (int) $notificationArray['request_id'];
                    $notificationArray['notification_type'] = 'request_approved';
                } catch (\Exception $e) {
                    // If parsing fails, use current time as fallback
                    $notificationArray['created_at'] = now()->toIso8601String();
                    unset($notificationArray['raw_updated_at']);
                    $notificationArray['notification_type'] = 'request_approved';
                }
                return $notificationArray;
            })->toArray();

            $notifications = array_merge($notifications, $approvedRequests);
        }

        // Item listed notifications (for borrowers)
        if ($userBorrowerId) {
            // Get items that were listed after the borrower requested a listing
            // We need to join item_listing_requests with items to find newly listed items
            $itemListedNotifications = DB::table('item_listing_requests')
                ->join('items', function($join) use ($userBorrowerId) {
                    $join->on('item_listing_requests.owner_id', '=', 'items.owner_id')
                         ->where('item_listing_requests.borrower_id', '=', $userBorrowerId);
                })
                ->join('owners', 'items.owner_id', '=', 'owners.owner_id')
                ->whereColumn('items.date_posted', '>=', 'item_listing_requests.created_at')
                ->where('items.date_posted', '>', now()->subDays(7)) // Show items listed in last 7 days
                ->select(
                    DB::raw('"Item Listed!" as title'),
                    DB::raw('CONCAT("An item you requested has been listed: ", items.item_name) as message'),
                    'items.date_posted as raw_date_posted',
                    DB::raw('"success" as type'),
                    DB::raw('false as is_read'),
                    DB::raw('CONCAT("item_listed_", items.item_id, "_", item_listing_requests.post_id) as notification_id'),
                    DB::raw('"item_listed" as notification_type'),
                    'items.item_id as item_id',
                    'item_listing_requests.post_id as post_id'
                )
                ->get();

            $itemListedNotifications = $itemListedNotifications->map(function ($notification) {
                $notificationArray = (array) $notification;
                try {
                    $timestamp = Carbon::parse($notificationArray['raw_date_posted']);
                    $notificationArray['created_at'] = $timestamp->toIso8601String();
                    unset($notificationArray['raw_date_posted']);
                } catch (\Exception $e) {
                    $notificationArray['created_at'] = now()->toIso8601String();
                    unset($notificationArray['raw_date_posted']);
                }
                return $notificationArray;
            })->toArray();

            $notifications = array_merge($notifications, $itemListedNotifications);
        }

        // Outbid notifications (for borrowers) - disabled until is_outbid column is added
        // if (in_array($user->role_type, ['Borrower', 'Both']) && isset($user->borrower_id)) {
        //     $outbidNotifications = DB::table('biddings')
        //         ->join('items', 'biddings.item_id', '=', 'items.item_id')
        //         ->where('biddings.bidder_id', $user->borrower_id)
        //         ->where('biddings.is_outbid', true)
        //         ->where('biddings.updated_at', '>', now()->subDays(7))
        //         ->select(
        //             DB::raw('CONCAT("You\'ve been outbid on ", items.item_name) as title'),
        //             DB::raw('CONCAT("Someone placed a higher bid on ", items.item_name) as message'),
        //             'biddings.updated_at as created_at',
        //             DB::raw('"error" as type'),
        //             DB::raw('false as is_read'),
        //             DB::raw('CONCAT("bid_", biddings.bid_id) as notification_id')
        //         )
        //         ->get();
        //
        //     $notifications = array_merge($notifications, $outbidNotifications->toArray());
        // }

        // Upcoming return deadlines (for borrowers)
        if ($userBorrowerId) {
            $upcomingReturns = DB::table('request_item')
                ->join('items', 'request_item.item_id', '=', 'items.item_id')
                ->where('request_item.borrower_id', $userBorrowerId)
                ->where('request_item.request_status', 'Approved')
                ->whereBetween('request_item.end_date', [now(), now()->addDays(2)])
                ->select(
                    DB::raw('CONCAT("Return deadline approaching: ", items.item_name) as title'),
                    DB::raw('CONCAT("Don\'t forget to return ", items.item_name, " soon!") as message'),
                    DB::raw('NOW() as created_at'),
                    DB::raw('"warning" as type'),
                    DB::raw('false as is_read'),
                    DB::raw('CONCAT("return_", request_item.request_id) as notification_id')
                )
                ->get();

            // Convert timestamps for upcoming returns
            $upcomingReturns = $upcomingReturns->map(function ($notification) {
                // Convert stdClass to array
                $notificationArray = (array) $notification;
                try {
                    $timestamp = Carbon::parse($notificationArray['created_at']);
                    $notificationArray['created_at'] = $timestamp->toIso8601String();
                } catch (\Exception $e) {
                    $notificationArray['created_at'] = now()->toIso8601String();
                }
                return $notificationArray;
            })->toArray();

            $notifications = array_merge($notifications, $upcomingReturns);
        }

        // Sort by created_at descending (all notifications should be arrays by now)
        usort($notifications, function ($a, $b) {
            $timeA = strtotime($a['created_at'] ?? '1970-01-01');
            $timeB = strtotime($b['created_at'] ?? '1970-01-01');
            return $timeB - $timeA;
        });

        \Log::info('Returning notifications', [
            'total_count' => count($notifications),
            'notifications' => $notifications,
        ]);

        return response()->json($notifications);
    }

    /**
     * Mark notification as read
     */
    public function update(Request $request, string $id)
    {
        // In a real implementation, you'd have a notifications table
        // For now, we'll just return success
        return response()->json(['message' => 'Notification marked as read']);
    }

    /**
     * Mark all notifications as read
     */
    public function markAllAsRead(Request $request)
    {
        // In a real implementation, you'd update a notifications table
        return response()->json(['message' => 'All notifications marked as read']);
    }

    /**
     * Get unread notification count
     */
    public function unreadCount(Request $request)
    {
        try {
            $notifications = $this->index($request);
            $data = json_decode($notifications->getContent(), true);
            if (!is_array($data)) {
                $data = [];
            }
            // Count all notifications since backend always returns is_read: false
            // Frontend will handle filtering based on localStorage
            $unreadCount = count($data);

            return response()->json(['count' => $unreadCount]);
        } catch (\Exception $e) {
            // Return 0 count on error to prevent frontend issues
            \Log::error('Notification unreadCount error: ' . $e->getMessage());
            return response()->json(['count' => 0]);
        }
    }
}

