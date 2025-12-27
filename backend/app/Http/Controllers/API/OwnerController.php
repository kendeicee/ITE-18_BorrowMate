<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Owner;
use Illuminate\Http\Request;

class OwnerController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        // List owners (basic public info)
        return response()->json(Owner::select('owner_id','id_number','full_name','email','department','trust_score','reputation_level','date_registered')->get());
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'id_number' => 'required|string|max:20|unique:owners',
            'full_name' => 'required|string|max:100',
            'email' => 'required|email|unique:owners',
            'password' => 'required|string|min:8',
            'department' => 'nullable|string|max:50',
            'contact_number' => 'nullable|string|max:15',
            'profile_image' => 'nullable|string|max:255',
        ]);

        $validated['password_hash'] = bcrypt($validated['password']);
        unset($validated['password']);

        $owner = Owner::create($validated);
        return response()->json($owner->makeHidden(['password_hash']), 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $owner = Owner::findOrFail($id);
        return response()->json($owner->makeHidden(['password_hash','remember_token']));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $auth = $request->user();
        if (!$auth) return response()->json(['message' => 'Unauthorized'], 401);
        
        // Get owner_id - user could be Owner or Borrower model
        $userOwnerId = null;
        $tableName = $auth->getTable() ?? 'unknown';
        $userId = $auth->getKey();
        
        // Detect model type and get owner ID
        if ($tableName === 'owners') {
            $userOwnerId = $userId;
        } elseif ($tableName === 'borrowers') {
            // If user has role_type Both, try to find their owner_id by email
            if ($auth->role_type === 'Both') {
                $owner = Owner::where('email', $auth->email)->first();
                if ($owner) {
                    $userOwnerId = $owner->owner_id;
                }
            }
        }
        
        // Fallback: check if user has owner_id property directly
        if (!$userOwnerId && isset($auth->owner_id)) {
            $userOwnerId = $auth->owner_id;
        }
        
        if (!$userOwnerId || (int)$id !== $userOwnerId) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        
        $owner = Owner::findOrFail($id);
        $validated = $request->validate([
            'full_name' => ['sometimes','string','max:100'],
            'department' => ['nullable','string','max:50'],
            'contact_number' => ['nullable','string','max:15'],
            'gcash_number' => ['nullable','string','max:15'],
            'profile_image' => ['nullable','string','max:255'],
        ]);
        $owner->update($validated);
        return response()->json($owner->fresh());
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $auth = request()->user();
        if (!$auth) return response()->json(['message' => 'Unauthorized'], 401);
        
        // Get owner_id - user could be Owner or Borrower model
        $userOwnerId = null;
        $tableName = $auth->getTable() ?? 'unknown';
        $userId = $auth->getKey();
        
        // Detect model type and get owner ID
        if ($tableName === 'owners') {
            $userOwnerId = $userId;
        } elseif ($tableName === 'borrowers') {
            // If user has role_type Both, try to find their owner_id by email
            if ($auth->role_type === 'Both') {
                $owner = Owner::where('email', $auth->email)->first();
                if ($owner) {
                    $userOwnerId = $owner->owner_id;
                }
            }
        }
        
        // Fallback: check if user has owner_id property directly
        if (!$userOwnerId && isset($auth->owner_id)) {
            $userOwnerId = $auth->owner_id;
        }
        
        if (!$userOwnerId || (int)$id !== $userOwnerId) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $owner = Owner::findOrFail($id);
        $owner->delete();
        return response()->json(['message' => 'Owner deleted successfully']);
    }

    /**
     * Upload profile image for an owner
     */
    public function uploadProfileImage(Request $request, string $id)
    {
        try {
            $auth = $request->user();
            if (!$auth) {
                return response()->json(['message' => 'Unauthorized'], 401);
            }
            
            // Get owner_id - user could be Owner or Borrower model
            $userOwnerId = null;
            $tableName = $auth->getTable() ?? 'unknown';
            $userId = $auth->getKey();
            
            // Detect model type and get owner ID
            if ($tableName === 'owners') {
                $userOwnerId = $userId;
            } elseif ($tableName === 'borrowers') {
                // If user has role_type Both, try to find their owner_id by email
                if ($auth->role_type === 'Both') {
                    $owner = Owner::where('email', $auth->email)->first();
                    if ($owner) {
                        $userOwnerId = $owner->owner_id;
                    }
                }
            }
            
            // Fallback: check if user has owner_id property directly
            if (!$userOwnerId && isset($auth->owner_id)) {
                $userOwnerId = $auth->owner_id;
            }
            
            if (!$userOwnerId || (int)$id !== $userOwnerId) {
                return response()->json(['message' => 'Forbidden'], 403);
            }

            $validated = $request->validate([
                'profile_image' => ['required', 'image', 'max:5120'], // 5MB max
            ]);

            $owner = Owner::findOrFail($id);

            // Delete old profile image if exists
            if ($owner->profile_image) {
                // Extract path from URL (handles various URL formats)
                $oldImagePath = preg_replace('#^https?://[^/]+/storage/#', '', $owner->profile_image);
                $oldImagePath = ltrim($oldImagePath, '/');
                if ($oldImagePath && \Storage::disk('public')->exists($oldImagePath)) {
                    \Storage::disk('public')->delete($oldImagePath);
                }
            }

            // Store new image
            if (!$request->hasFile('profile_image')) {
                return response()->json(['message' => 'No file uploaded'], 422);
            }

            $imagePath = $request->file('profile_image')->store('profile-images', 'public');
            
            if (!$imagePath) {
                return response()->json(['message' => 'Failed to store image'], 500);
            }
            
            // Generate full URL - use request scheme and host to ensure correct port
            $baseUrl = $request->getSchemeAndHttpHost();
            $profileImageUrl = $baseUrl . '/storage/' . $imagePath;

            // Update owner profile image
            $owner->profile_image = $profileImageUrl;
            $owner->save();

            return response()->json($owner->makeHidden(['password_hash', 'remember_token']));
        } catch (\Exception $e) {
            \Log::error('Profile image upload error: ' . $e->getMessage(), [
                'user_id' => $id,
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json(['message' => 'Failed to upload profile image: ' . $e->getMessage()], 500);
        }
    }
}
