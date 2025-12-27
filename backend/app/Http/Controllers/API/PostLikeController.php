<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\PostLike;
use App\Models\RequestedUnlistedItem;
use App\Services\SocketService;
use Illuminate\Http\Request;

class PostLikeController extends Controller
{
    protected $socketService;

    public function __construct(SocketService $socketService)
    {
        $this->socketService = $socketService;
    }

    /**
     * Toggle like on a post
     */
    public function toggle(Request $request, $postId)
    {
        $user = $request->user();
        $this->ensureOwner($user);

        // Get owner_id for the user
        $ownerId = $this->getOwnerId($user);
        if (!$ownerId) {
            return response()->json(['message' => 'Unable to determine owner ID'], 400);
        }

        $post = RequestedUnlistedItem::findOrFail($postId);

        // Check if like already exists
        $existingLike = PostLike::where('post_id', $postId)
            ->where('owner_id', $ownerId)
            ->first();

        if ($existingLike) {
            // Unlike - delete the like
            $existingLike->delete();
            $liked = false;
        } else {
            // Like - create new like
            PostLike::create([
                'post_id' => $postId,
                'owner_id' => $ownerId,
            ]);
            $liked = true;

            // Send notification to borrower
            try {
                $this->socketService->emitNewNotification($post->requester_id, [
                    'title' => 'Post Liked',
                    'message' => "Owner {$user->full_name} liked your post: {$post->item_name}",
                    'type' => 'info',
                    'post_id' => $postId,
                    'owner_id' => $ownerId,
                    'owner_name' => $user->full_name,
                    'item_name' => $post->item_name,
                    'notification_type' => 'post_liked',
                    'created_at' => now()->toIso8601String(),
                ]);
            } catch (\Exception $e) {
                \Log::error('Failed to send like notification', ['error' => $e->getMessage()]);
            }
        }

        return response()->json([
            'liked' => $liked,
            'likes_count' => PostLike::where('post_id', $postId)->count(),
        ]);
    }

    /**
     * Check if current owner liked the post
     */
    public function isLiked(Request $request, $postId)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['liked' => false]);
        }

        $ownerId = $this->getOwnerId($user);
        if (!$ownerId) {
            return response()->json(['liked' => false]);
        }

        $liked = PostLike::where('post_id', $postId)
            ->where('owner_id', $ownerId)
            ->exists();

        return response()->json(['liked' => $liked]);
    }

    /**
     * Get likes count for a post
     */
    public function getLikesCount($postId)
    {
        $count = PostLike::where('post_id', $postId)->count();
        return response()->json(['count' => $count]);
    }

    private function ensureOwner($user): void
    {
        if (!$user) abort(401, 'Unauthorized');
        if (!in_array($user->role_type, ['Owner', 'Both'])) abort(403, 'Only owners can perform this action');
    }

    private function getOwnerId($user)
    {
        $tableName = $user->getTable() ?? 'unknown';
        if ($tableName === 'owners') {
            return $user->getKey();
        } elseif ($tableName === 'borrowers' && $user->role_type === 'Both') {
            $owner = \App\Models\Owner::where('email', $user->email)->first();
            return $owner ? $owner->owner_id : null;
        } elseif (isset($user->owner_id)) {
            return $user->owner_id;
        }
        return null;
    }
}
