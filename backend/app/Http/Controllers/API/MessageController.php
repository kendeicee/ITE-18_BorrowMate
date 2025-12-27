<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Message;
use App\Models\Borrower;
use App\Models\Owner;
use App\Services\SocketService;
use Illuminate\Http\Request;

class MessageController extends Controller
{
    /**
     * Get borrower_id from user (handles owners and borrowers)
     * For owners, finds or creates a borrower account automatically
     */
    private function getBorrowerId($user)
    {
        if (!$user) {
            abort(401, 'Unauthorized');
        }
        
        $borrowerId = null;
        $tableName = $user->getTable() ?? 'unknown';
        $userId = $user->getKey();
        
        // If user is from borrowers table, use their ID directly
        if ($tableName === 'borrowers') {
            $borrowerId = $userId;
        }
        // If user has borrower_id property directly
        elseif (isset($user->borrower_id)) {
            $borrowerId = $user->borrower_id;
        }
        // If user is an owner, find or create their borrower account
        elseif ($tableName === 'owners' && isset($user->email)) {
            // Try to find existing borrower account by email
            $borrower = Borrower::where('email', $user->email)->first();
            
            if ($borrower) {
                $borrowerId = $borrower->borrower_id;
                // If borrower exists but profile_image is null and owner has one, sync it
                if (!$borrower->profile_image && $user->profile_image) {
                    $borrower->update(['profile_image' => $user->profile_image]);
                }
            } else {
                // Create a borrower account for the owner so they can message
                // This allows owners to message without requiring role_type 'Both'
                // Generate unique id_number if owner's id_number already exists in borrowers
                $idNumber = $user->id_number;
                if ($idNumber && Borrower::where('id_number', $idNumber)->exists()) {
                    $idNumber = 'OWN-' . $user->owner_id . '-' . time();
                } elseif (!$idNumber) {
                    $idNumber = 'OWN-' . $user->owner_id;
                }
                
                $borrower = Borrower::create([
                    'id_number' => $idNumber,
                    'full_name' => $user->full_name,
                    'email' => $user->email,
                    'password_hash' => $user->password_hash, // Same password
                    'department' => $user->department,
                    'contact_number' => $user->contact_number,
                    'profile_image' => $user->profile_image,
                    'trust_score' => $user->trust_score ?? 100,
                    'role_type' => $user->role_type === 'Owner' ? 'Both' : $user->role_type,
                    'date_registered' => $user->date_registered ?? now(),
                ]);
                $borrowerId = $borrower->borrower_id;
            }
        }
        // Fallback: try to find by email for any user
        elseif (isset($user->email)) {
            $borrower = Borrower::where('email', $user->email)->first();
            if ($borrower) {
                $borrowerId = $borrower->borrower_id;
            }
        }
        
        if (!$borrowerId) {
            abort(403, 'Unable to set up messaging account. Please contact support.');
        }
        
        return $borrowerId;
    }

    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $user = request()->user();
        $borrowerId = $this->getBorrowerId($user);
        
        // Log for debugging
        \Log::info('Fetching messages for borrower', [
            'borrower_id' => $borrowerId,
            'user_table' => $user->getTable(),
            'user_id' => $user->getKey(),
        ]);
        
        $messages = Message::with(['sender', 'receiver'])
            ->where(function($query) use ($borrowerId) {
                $query->where('sender_id', $borrowerId)
                      ->orWhere('receiver_id', $borrowerId);
            })
            ->orderByDesc('sent_at')
            ->orderByDesc('created_at') // Secondary sort by created_at for consistency
            ->get()
            ->map(function($msg) use ($borrowerId) {
                // If sender/receiver has role_type 'Both' but profile_image is null, try to get it from owner account
                if ($msg->sender && $msg->sender->role_type === 'Both' && !$msg->sender->profile_image) {
                    $owner = Owner::where('email', $msg->sender->email)->first();
                    if ($owner && $owner->profile_image) {
                        $msg->sender->profile_image = $owner->profile_image;
                        // Update the borrower account in the database for future queries
                        $msg->sender->update(['profile_image' => $owner->profile_image]);
                    }
                }
                if ($msg->receiver && $msg->receiver->role_type === 'Both' && !$msg->receiver->profile_image) {
                    $owner = Owner::where('email', $msg->receiver->email)->first();
                    if ($owner && $owner->profile_image) {
                        $msg->receiver->profile_image = $owner->profile_image;
                        // Update the borrower account in the database for future queries
                        $msg->receiver->update(['profile_image' => $owner->profile_image]);
                    }
                }
                // Verify sender relationship is correct
                if ($msg->sender) {
                    // Sender should match sender_id
                    if ($msg->sender->borrower_id != $msg->sender_id) {
                        \Log::warning('Message sender relationship mismatch', [
                            'message_id' => $msg->message_id,
                            'sender_id' => $msg->sender_id,
                            'sender_borrower_id' => $msg->sender->borrower_id,
                        ]);
                        // Reload sender to ensure correct data
                        $msg->load('sender');
                    }
                    // If sender is ourselves, that's fine - but verify it matches
                    if ($msg->sender_id == $borrowerId && $msg->sender->borrower_id != $borrowerId) {
                        \Log::error('Message sender relationship points to wrong borrower', [
                            'message_id' => $msg->message_id,
                            'sender_id' => $msg->sender_id,
                            'sender_borrower_id' => $msg->sender->borrower_id,
                            'expected_borrower_id' => $borrowerId,
                        ]);
                        $msg->sender = null;
                    }
                }
                
                // Verify receiver relationship is correct
                if ($msg->receiver) {
                    // Receiver should match receiver_id
                    if ($msg->receiver->borrower_id != $msg->receiver_id) {
                        \Log::warning('Message receiver relationship mismatch', [
                            'message_id' => $msg->message_id,
                            'receiver_id' => $msg->receiver_id,
                            'receiver_borrower_id' => $msg->receiver->borrower_id,
                        ]);
                        // Reload receiver to ensure correct data
                        $msg->load('receiver');
                    }
                    // Receiver should NOT be ourselves (unless there's a data issue)
                    if ($msg->receiver_id == $borrowerId && $msg->receiver->borrower_id != $borrowerId) {
                        \Log::error('Message receiver relationship points to wrong borrower', [
                            'message_id' => $msg->message_id,
                            'receiver_id' => $msg->receiver_id,
                            'receiver_borrower_id' => $msg->receiver->borrower_id,
                            'expected_borrower_id' => $borrowerId,
                        ]);
                        $msg->receiver = null;
                    }
                }
                
                return $msg;
            });
        
        // Log for debugging
        \Log::info('Messages found', [
            'borrower_id' => $borrowerId,
            'count' => $messages->count(),
            'message_ids' => $messages->pluck('message_id')->toArray(),
        ]);
        
        // Include the user's borrower_id in the response so frontend knows which messages are theirs
        return response()->json([
            'data' => $messages,
            'user_borrower_id' => $borrowerId,
        ]);
    }

    /**
     * Get borrower_id from a user ID (could be borrower_id or owner_id)
     * Used for resolving receiver_id when messaging
     */
    private function resolveReceiverBorrowerId($userId)
    {
        // First check if it's already a borrower_id
        $borrower = Borrower::find($userId);
        if ($borrower) {
            return $borrower->borrower_id;
        }
        
        // If not found, check if it's an owner_id
        $owner = Owner::find($userId);
        if ($owner && isset($owner->email)) {
            // Find or create borrower account for the owner
            $borrower = Borrower::where('email', $owner->email)->first();
            if (!$borrower) {
                // Create borrower account for the owner
                // Generate unique id_number if owner's id_number already exists in borrowers
                $idNumber = $owner->id_number;
                if ($idNumber && Borrower::where('id_number', $idNumber)->exists()) {
                    $idNumber = 'OWN-' . $owner->owner_id . '-' . time();
                } elseif (!$idNumber) {
                    $idNumber = 'OWN-' . $owner->owner_id;
                }
                
                $borrower = Borrower::create([
                    'id_number' => $idNumber,
                    'full_name' => $owner->full_name,
                    'email' => $owner->email,
                    'password_hash' => $owner->password_hash,
                    'department' => $owner->department,
                    'contact_number' => $owner->contact_number,
                    'profile_image' => $owner->profile_image,
                    'trust_score' => $owner->trust_score ?? 100,
                    'role_type' => $owner->role_type === 'Owner' ? 'Both' : $owner->role_type,
                    'date_registered' => $owner->date_registered ?? now(),
                ]);
            }
            return $borrower->borrower_id;
        }
        
        return null;
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $user = $request->user();
        $senderBorrowerId = $this->getBorrowerId($user);
        
        $validated = $request->validate([
            'receiver_id' => ['required', 'integer'],
            'content' => ['required', 'string'],
        ]);
        
        // Resolve receiver_id - could be borrower_id or owner_id
        $receiverBorrowerId = $this->resolveReceiverBorrowerId($validated['receiver_id']);
        
        if (!$receiverBorrowerId) {
            return response()->json(['message' => 'Receiver not found'], 404);
        }
        
        // Critical: Ensure receiver is not the same as sender
        if ($receiverBorrowerId == $senderBorrowerId) {
            \Log::warning('Attempted to message self', [
                'sender_borrower_id' => $senderBorrowerId,
                'receiver_borrower_id' => $receiverBorrowerId,
                'original_receiver_id' => $validated['receiver_id'],
            ]);
            return response()->json(['message' => 'Cannot message yourself'], 422);
        }
        
        // Verify receiver exists and is different from sender
        $receiver = Borrower::find($receiverBorrowerId);
        if (!$receiver) {
            return response()->json(['message' => 'Receiver not found'], 404);
        }
        
        if ($receiver->borrower_id == $senderBorrowerId) {
            \Log::error('Receiver borrower_id matches sender - data corruption detected', [
                'sender_borrower_id' => $senderBorrowerId,
                'receiver_borrower_id' => $receiverBorrowerId,
            ]);
            return response()->json(['message' => 'Invalid receiver'], 422);
        }
        
        $msg = Message::create([
            'sender_id' => $senderBorrowerId,
            'receiver_id' => $receiverBorrowerId,
            'content' => $validated['content'],
            'sent_at' => now(),
        ]);

        // Ensure message is saved to database - Message::create() already saves it
        // Refresh to get the latest data from database including message_id
        $msg->refresh();
        
        // Verify message was saved correctly
        if (!$msg->message_id) {
            \Log::error('Message was not saved correctly', [
                'sender_id' => $senderBorrowerId,
                'receiver_id' => $receiverBorrowerId,
                'content' => $validated['content'],
            ]);
            return response()->json(['message' => 'Failed to save message'], 500);
        }
        
        // Load relationships for socket event - ensure we get fresh data
        $msg->load(['sender', 'receiver']);
        
        // If sender/receiver has role_type 'Both' but profile_image is null, try to get it from owner account
        if ($msg->sender && $msg->sender->role_type === 'Both' && !$msg->sender->profile_image) {
            $owner = Owner::where('email', $msg->sender->email)->first();
            if ($owner && $owner->profile_image) {
                $msg->sender->profile_image = $owner->profile_image;
                // Update the borrower account in the database for future queries
                $msg->sender->update(['profile_image' => $owner->profile_image]);
            }
        }
        if ($msg->receiver && $msg->receiver->role_type === 'Both' && !$msg->receiver->profile_image) {
            $owner = Owner::where('email', $msg->receiver->email)->first();
            if ($owner && $owner->profile_image) {
                $msg->receiver->profile_image = $owner->profile_image;
                // Update the borrower account in the database for future queries
                $msg->receiver->update(['profile_image' => $owner->profile_image]);
            }
        }
        
        // Verify relationships are correct (defensive check)
        if ($msg->sender && $msg->sender->borrower_id !== $senderBorrowerId) {
            \Log::warning('Message sender relationship mismatch', [
                'message_id' => $msg->message_id,
                'expected_sender_id' => $senderBorrowerId,
                'actual_sender_id' => $msg->sender->borrower_id,
            ]);
        }
        if ($msg->receiver && $msg->receiver->borrower_id !== $receiverBorrowerId) {
            \Log::warning('Message receiver relationship mismatch', [
                'message_id' => $msg->message_id,
                'expected_receiver_id' => $receiverBorrowerId,
                'actual_receiver_id' => $msg->receiver->borrower_id,
            ]);
        }

        // Prepare message data with relationships for socket event
        $messageData = [
            'message_id' => $msg->message_id,
            'sender_id' => $msg->sender_id,
            'receiver_id' => $msg->receiver_id,
            'content' => $msg->content,
            'sent_at' => $msg->sent_at ? $msg->sent_at->toISOString() : null,
            'created_at' => $msg->created_at ? $msg->created_at->toISOString() : null,
            'is_read' => $msg->is_read,
            'sender' => $msg->sender ? [
                'borrower_id' => $msg->sender->borrower_id,
                'full_name' => $msg->sender->full_name,
                'profile_image' => $msg->sender->profile_image,
            ] : null,
            'receiver' => $msg->receiver ? [
                'borrower_id' => $msg->receiver->borrower_id,
                'full_name' => $msg->receiver->full_name,
                'profile_image' => $msg->receiver->profile_image,
            ] : null,
        ];

        // Emit socket event for real-time updates
        $socketService = new SocketService();
        $socketService->emitNewMessage($messageData, $senderBorrowerId, $receiverBorrowerId);

        // Return message with relationships for API response
        return response()->json($msg->load(['sender', 'receiver']), 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $user = request()->user();
        $borrowerId = $this->getBorrowerId($user);
        $msg = Message::findOrFail($id);
        if (!in_array($borrowerId, [$msg->sender_id, $msg->receiver_id])) return response()->json(['message' => 'Forbidden'], 403);
        return response()->json($msg);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $user = $request->user();
        $borrowerId = $this->getBorrowerId($user);
        $msg = Message::findOrFail($id);
        if ($msg->receiver_id !== $borrowerId) return response()->json(['message' => 'Forbidden'], 403);
        $validated = $request->validate([
            'is_read' => ['required', 'boolean'],
        ]);
        $msg->update($validated);
        return response()->json($msg);
    }

    /**
     * Mark messages as read for a conversation
     */
    public function markAsRead(Request $request)
    {
        $user = $request->user();
        $borrowerId = $this->getBorrowerId($user);
        
        $validated = $request->validate([
            'sender_id' => ['required', 'integer', 'exists:borrowers,borrower_id'],
        ]);

        // Mark all unread messages from this sender to the current user as read
        $updated = Message::where('sender_id', $validated['sender_id'])
            ->where('receiver_id', $borrowerId)
            ->where('is_read', false)
            ->update(['is_read' => true]);

        // Emit socket event to notify sender that messages were read
        $socketService = new SocketService();
        $socketService->emitToUser($validated['sender_id'], 'messages_read', [
            'receiver_id' => $borrowerId,
            'count' => $updated,
        ]);

        return response()->json(['message' => 'Messages marked as read', 'count' => $updated]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $user = request()->user();
        $borrowerId = $this->getBorrowerId($user);
        $msg = Message::findOrFail($id);
        if (!in_array($borrowerId, [$msg->sender_id, $msg->receiver_id])) return response()->json(['message' => 'Forbidden'], 403);
        $msg->delete();
        return response()->json(['message' => 'Deleted']);
    }
}
