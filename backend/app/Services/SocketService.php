<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class SocketService
{
    private $socketUrl;

    public function __construct()
    {
        $this->socketUrl = env('SOCKET_SERVER_URL', 'http://localhost:3001');
    }

    /**
     * Emit an event to a specific user
     */
    public function emitToUser($userId, $event, $data)
    {
        try {
            // Ensure userId is a string
            $userId = (string) $userId;
            
            $response = Http::timeout(5)->post("{$this->socketUrl}/emit", [
                'event' => $event,
                'userId' => $userId,
                'data' => $data,
            ]);

            if (!$response->successful()) {
                Log::warning('Failed to emit socket event', [
                    'userId' => $userId,
                    'event' => $event,
                    'status' => $response->status(),
                    'response' => $response->body(),
                ]);
            } else {
                Log::info('Socket event emitted successfully', [
                    'userId' => $userId,
                    'event' => $event,
                    'response' => $response->json(),
                ]);
            }

            return $response->json();
        } catch (\Exception $e) {
            Log::error('Socket service error', [
                'userId' => $userId,
                'event' => $event,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Broadcast an event to multiple users
     */
    public function broadcastToUsers(array $userIds, $event, $data)
    {
        try {
            $response = Http::post("{$this->socketUrl}/broadcast", [
                'event' => $event,
                'userIds' => $userIds,
                'data' => $data,
            ]);

            if (!$response->successful()) {
                Log::warning('Failed to broadcast socket event', [
                    'userIds' => $userIds,
                    'event' => $event,
                    'status' => $response->status(),
                ]);
            }

            return $response->json();
        } catch (\Exception $e) {
            Log::error('Socket broadcast error: ' . $e->getMessage());
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Emit new message event
     */
    public function emitNewMessage($message, $senderId, $receiverId)
    {
        // Emit to receiver
        $this->emitToUser($receiverId, 'new_message', [
            'message' => $message,
            'sender_id' => $senderId,
        ]);

        // Also emit to sender (for real-time updates)
        $this->emitToUser($senderId, 'message_sent', [
            'message' => $message,
            'receiver_id' => $receiverId,
        ]);
    }

    /**
     * Emit new notification event
     */
    public function emitNewNotification($userId, $notification)
    {
        $this->emitToUser($userId, 'new_notification', $notification);
    }
}

