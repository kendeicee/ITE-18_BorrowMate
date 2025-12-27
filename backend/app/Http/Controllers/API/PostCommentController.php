<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\PostComment;
use App\Models\RequestedUnlistedItem;
use App\Services\SocketService;
use Illuminate\Http\Request;

class PostCommentController extends Controller
{
    protected $socketService;

    public function __construct(SocketService $socketService)
    {
        $this->socketService = $socketService;
    }

    /**
     * Get all comments for a post
     */
    public function index($postId)
    {
        $comments = PostComment::with('owner')
            ->where('post_id', $postId)
            ->orderBy('created_at', 'asc')
            ->get();

        return response()->json($comments);
    }

    /**
     * Create a new comment
     */
    public function store(Request $request, $postId)
    {
        $user = $request->user();
        $this->ensureOwner($user);

        // Get owner_id for the user
        $ownerId = $this->getOwnerId($user);
        if (!$ownerId) {
            return response()->json(['message' => 'Unable to determine owner ID'], 400);
        }

        $validated = $request->validate([
            'comment_text' => ['required', 'string', 'max:1000'],
        ]);

        $post = RequestedUnlistedItem::findOrFail($postId);

        $comment = PostComment::create([
            'post_id' => $postId,
            'owner_id' => $ownerId,
            'comment_text' => $validated['comment_text'],
        ]);

        // Send notification to borrower
        try {
            $this->socketService->emitNewNotification($post->requester_id, [
                'title' => 'Post Commented',
                'message' => "Owner {$user->full_name} commented on your post: {$post->item_name}",
                'type' => 'info',
                'post_id' => $postId,
                'comment_id' => $comment->comment_id,
                'owner_id' => $ownerId,
                'owner_name' => $user->full_name,
                'item_name' => $post->item_name,
                'notification_type' => 'post_commented',
                'created_at' => now()->toIso8601String(),
            ]);
        } catch (\Exception $e) {
            \Log::error('Failed to send comment notification', ['error' => $e->getMessage()]);
        }

        return response()->json($comment->load('owner'), 201);
    }

    /**
     * Update a comment
     */
    public function update(Request $request, $commentId)
    {
        $user = $request->user();
        $this->ensureOwner($user);

        $ownerId = $this->getOwnerId($user);
        if (!$ownerId) {
            return response()->json(['message' => 'Unable to determine owner ID'], 400);
        }

        $comment = PostComment::findOrFail($commentId);

        // Check if comment belongs to current owner
        if ($comment->owner_id !== $ownerId) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $validated = $request->validate([
            'comment_text' => ['required', 'string', 'max:1000'],
        ]);

        $comment->update($validated);

        return response()->json($comment->load('owner'));
    }

    /**
     * Delete a comment
     */
    public function destroy($commentId)
    {
        $user = request()->user();
        $this->ensureOwner($user);

        $ownerId = $this->getOwnerId($user);
        if (!$ownerId) {
            return response()->json(['message' => 'Unable to determine owner ID'], 400);
        }

        $comment = PostComment::findOrFail($commentId);

        // Check if comment belongs to current owner
        if ($comment->owner_id !== $ownerId) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $comment->delete();

        return response()->json(['message' => 'Comment deleted']);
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
