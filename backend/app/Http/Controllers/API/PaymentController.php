<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\RequestItem;
use App\Models\Borrower;
use App\Models\Owner;
use App\Services\SocketService;
use Illuminate\Http\Request;

class PaymentController extends Controller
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
            } else {
                // Create a borrower account for the owner so they can make payments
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
                    'password_hash' => $user->password_hash,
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
            abort(403, 'Unable to set up payment account. Please contact support.');
        }
        
        return $borrowerId;
    }

    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $user = request()->user();
        $query = Payment::with(['item', 'borrower', 'owner']);
        if ($user) {
            $borrowerId = $this->getBorrowerId($user);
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
            
            $query->where(function ($q) use ($borrowerId, $ownerId) {
                if ($borrowerId) {
                    $q->where('borrower_id', $borrowerId);
                }
                if ($ownerId) {
                    $q->orWhere('owner_id', $ownerId);
                }
            });
        }
        return response()->json($query->orderByDesc('date_paid')->get());
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user) abort(401, 'Unauthorized');
        
        $borrowerId = $this->getBorrowerId($user);
        
        $validated = $request->validate([
            'owner_id' => ['required', 'integer', 'exists:owners,owner_id'],
            'item_id' => ['nullable', 'integer', 'exists:items,item_id'],
            'request_id' => ['nullable', 'integer', 'exists:request_item,request_id'],
            'unlisted_request_id' => ['nullable', 'integer', 'exists:requested_unlisted_items,unlisted_request_id'],
            'amount' => ['required', 'numeric', 'min:0'],
            'payment_method' => ['required', 'in:GCash,Cash on Pick-up'],
            'proof_photo_url' => ['nullable', 'string'], // Base64 encoded image or URL string
            'payment_type' => ['nullable', 'in:rental,deposit'],
            'payment_status' => ['nullable', 'in:Pending,Completed,Refunded'],
            'date_paid' => ['nullable', 'date'],
        ]);
        
        // For GCash payments, proof_photo_url is required
        if ($validated['payment_method'] === 'GCash' && empty($validated['proof_photo_url'])) {
            return response()->json([
                'message' => 'Proof of payment is required for GCash payments',
                'error_type' => 'missing_proof'
            ], 422);
        }
        
        // Default payment_type to rental if not specified
        if (!isset($validated['payment_type'])) {
            $validated['payment_type'] = 'rental';
        }
        
        // For Cash on Pick-up, payment_status defaults to Pending (owner will mark as completed)
        if ($validated['payment_method'] === 'Cash on Pick-up' && !isset($validated['payment_status'])) {
            $validated['payment_status'] = 'Pending';
        }
        
        // For GCash, payment_status defaults to Pending (owner will verify and mark as completed)
        if ($validated['payment_method'] === 'GCash' && !isset($validated['payment_status'])) {
            $validated['payment_status'] = 'Pending';
        }
        
        $payment = Payment::create(array_merge($validated, [
            'borrower_id' => $borrowerId,
        ]));
        
            $socketService = new SocketService();
        
        // Notify owner about new payment (especially for GCash with proof)
        if (isset($validated['request_id'])) {
            $requestItem = RequestItem::with(['item', 'item.owner'])->find($validated['request_id']);
            if ($requestItem && $requestItem->item && $requestItem->item->owner) {
                $owner = $requestItem->item->owner;
                $ownerBorrower = Borrower::where('email', $owner->email)->first();
                
                if ($ownerBorrower) {
                    $socketService->emitNewNotification($ownerBorrower->borrower_id, [
                        'title' => 'New Payment Received',
                        'message' => "Payment for {$requestItem->item->item_name} from {$user->full_name}" . ($validated['payment_method'] === 'GCash' ? ' (Please verify proof of payment)' : ''),
                        'type' => $validated['payment_method'] === 'GCash' ? 'info' : 'success',
                    'request_id' => $requestItem->request_id,
                        'payment_id' => $payment->payment_id,
                        'notification_type' => 'payment_received',
                        'created_at' => now()->toIso8601String(),
                ]);
                }
            }
        }
        
        return response()->json($payment->load(['item', 'borrower', 'owner']), 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        return response()->json(Payment::with(['item', 'borrower', 'owner'])->findOrFail($id));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $user = $request->user();
        $payment = Payment::with(['requestItem', 'item'])->findOrFail($id);
        
        // Check permissions - borrower can update their own payments, owner can update payments for their items
        $canUpdate = false;
        $userBorrowerId = $this->getBorrowerId($user);
        $userOwnerId = null;
        $tableName = $user->getTable() ?? 'unknown';
        $userId = $user->getKey();
        
        if ($tableName === 'owners') {
            $userOwnerId = $userId;
        } elseif ($tableName === 'borrowers' && $user->role_type === 'Both') {
            $owner = Owner::where('email', $user->email)->first();
            if ($owner) {
                $userOwnerId = $owner->owner_id;
            }
        }
        
        if ($payment->borrower_id === $userBorrowerId) {
            $canUpdate = true; // Borrower can update their own payments
        } elseif ($userOwnerId && $payment->owner_id === $userOwnerId) {
            $canUpdate = true; // Owner can update payments for their items
        }
        
        if (!$canUpdate) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        
        $validated = $request->validate([
            'payment_status' => ['sometimes', 'in:Pending,Completed,Refunded'],
            'proof_photo_url' => ['nullable', 'string'],
            'date_paid' => ['nullable', 'date'],
        ]);
        
        // Convert ISO 8601 date string to MySQL datetime format if provided
        if (isset($validated['date_paid']) && $validated['date_paid']) {
            try {
                $date = new \DateTime($validated['date_paid']);
                $validated['date_paid'] = $date->format('Y-m-d H:i:s');
            } catch (\Exception $e) {
                // If date parsing fails, use current datetime
                $validated['date_paid'] = now()->format('Y-m-d H:i:s');
            }
        }
        
        $oldStatus = $payment->payment_status;
        $payment->update($validated);
        $payment = $payment->fresh()->load(['item', 'borrower', 'owner', 'requestItem']);
        
        $socketService = new SocketService();
        
        // If payment status changed to Completed, notify borrower
        if (isset($validated['payment_status']) && $validated['payment_status'] === 'Completed' && $oldStatus !== 'Completed') {
            if ($payment->requestItem && $payment->borrower_id) {
                $itemName = $payment->item ? $payment->item->item_name : 'item';
                $socketService->emitNewNotification($payment->borrower_id, [
                    'title' => 'Payment Verified',
                    'message' => "Your payment for {$itemName} has been verified. You can now pick up the item.",
                    'type' => 'success',
                    'request_id' => $payment->request_id,
                    'notification_type' => 'payment_verified',
                    'created_at' => now()->toIso8601String(),
                ]);
            }
        }
        
        // If payment status changed to Refunded, notify borrower
        if (isset($validated['payment_status']) && $validated['payment_status'] === 'Refunded' && $oldStatus !== 'Refunded') {
            if ($payment->requestItem && $payment->borrower_id) {
                $itemName = $payment->item ? $payment->item->item_name : 'item';
                $socketService->emitNewNotification($payment->borrower_id, [
                    'title' => 'Deposit Refunded',
                    'message' => "Your deposit for {$itemName} has been refunded.",
                    'type' => 'success',
                    'request_id' => $payment->request_id,
                    'notification_type' => 'deposit_refunded',
                    'created_at' => now()->toIso8601String(),
                ]);
            }
        }
        
        return response()->json($payment);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $user = request()->user();
        if (!$user) abort(401, 'Unauthorized');
        
        $payment = Payment::findOrFail($id);
        $userBorrowerId = $this->getBorrowerId($user);
        
        if ($payment->borrower_id !== $userBorrowerId) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        
        $payment->delete();
        return response()->json(['message' => 'Deleted']);
    }
}
