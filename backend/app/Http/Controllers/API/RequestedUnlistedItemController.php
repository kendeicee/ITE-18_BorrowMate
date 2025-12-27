<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\RequestedUnlistedItem;
use Illuminate\Http\Request;

class RequestedUnlistedItemController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        
        // Get borrower_id for the user
        $userBorrowerId = null;
        if ($user) {
            $tableName = $user->getTable() ?? 'unknown';
            if ($tableName === 'borrowers') {
                $userBorrowerId = $user->getKey();
            } elseif (isset($user->borrower_id)) {
                $userBorrowerId = $user->borrower_id;
            }
        }
        
        $query = RequestedUnlistedItem::with(['requester', 'likes.owner', 'comments.owner']);
        
        // Filter by my_requests param if provided, otherwise return all
        if ($request->boolean('my_requests') && $userBorrowerId) {
            $query->where('requester_id', $userBorrowerId);
        }
        
        $posts = $query->orderByDesc('date_requested')->get();
        
        // Add likes_count and comments_count, and check if current user liked each post
        $posts->transform(function ($post) use ($user, $userBorrowerId) {
            $post->likes_count = $post->likes->count();
            $post->comments_count = $post->comments->count();
            
            // Check if current owner liked this post
            $ownerId = null;
            if ($user) {
                $tableName = $user->getTable() ?? 'unknown';
                if ($tableName === 'owners') {
                    $ownerId = $user->getKey();
                } elseif ($tableName === 'borrowers' && $user->role_type === 'Both') {
                    $owner = \App\Models\Owner::where('email', $user->email)->first();
                    $ownerId = $owner ? $owner->owner_id : null;
                } elseif (isset($user->owner_id)) {
                    $ownerId = $user->owner_id;
                }
            }
            
            $post->is_liked = $ownerId ? $post->likes->contains('owner_id', $ownerId) : false;
            
            return $post;
        });
        
        return response()->json($posts);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $user = $request->user();
        $this->ensureBorrower($user);
        // Get borrower_id for the user
        $userBorrowerId = null;
        $tableName = $user->getTable() ?? 'unknown';
        if ($tableName === 'borrowers') {
            $userBorrowerId = $user->getKey();
        } elseif (isset($user->borrower_id)) {
            $userBorrowerId = $user->borrower_id;
        }
        
        if (!$userBorrowerId) {
            return response()->json(['message' => 'Unable to determine borrower ID'], 400);
        }
        
        $validated = $request->validate([
            'item_name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string'],
            'category' => ['nullable', 'string', 'max:100'],
            'needed_from' => ['required', 'date'],
            'needed_until' => ['required', 'date', 'after_or_equal:needed_from'],
            'image_url' => ['nullable', 'string'], // Base64 encoded image
            'budget' => ['nullable', 'numeric', 'min:0'],
        ]);
        $req = RequestedUnlistedItem::create(array_merge($validated, [
            'requester_id' => $userBorrowerId,
            'date_requested' => now(),
        ]));
        return response()->json($req->load('requester'), 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $req = RequestedUnlistedItem::findOrFail($id);
        return response()->json($req);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $user = $request->user();
        $req = RequestedUnlistedItem::findOrFail($id);
        
        // Get borrower_id for the user
        $userBorrowerId = null;
        $tableName = $user->getTable() ?? 'unknown';
        if ($tableName === 'borrowers') {
            $userBorrowerId = $user->getKey();
        } elseif (isset($user->borrower_id)) {
            $userBorrowerId = $user->borrower_id;
        }
        
        if ($req->requester_id !== $userBorrowerId) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        $validated = $request->validate([
            'item_name' => ['sometimes', 'string', 'max:100'],
            'description' => ['nullable', 'string'],
            'category' => ['nullable', 'string', 'max:100'],
            'needed_from' => ['sometimes', 'date'],
            'needed_until' => ['sometimes', 'date'],
            'request_status' => ['sometimes', 'in:Pending,Listed,Rejected'],
            'image_url' => ['nullable', 'string'],
            'budget' => ['nullable', 'numeric', 'min:0'],
        ]);
        $req->update($validated);
        return response()->json($req);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $user = request()->user();
        $req = RequestedUnlistedItem::findOrFail($id);
        
        // Get borrower_id for the user
        $userBorrowerId = null;
        $tableName = $user->getTable() ?? 'unknown';
        if ($tableName === 'borrowers') {
            $userBorrowerId = $user->getKey();
        } elseif (isset($user->borrower_id)) {
            $userBorrowerId = $user->borrower_id;
        }
        
        if ($req->requester_id !== $userBorrowerId) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        $req->delete();
        return response()->json(['message' => 'Deleted']);
    }

    private function ensureBorrower($user): void
    {
        if (!$user) abort(401, 'Unauthorized');
        if (!in_array($user->role_type, ['Borrower', 'Both'])) abort(403, 'Only borrowers can perform this action');
    }
}
