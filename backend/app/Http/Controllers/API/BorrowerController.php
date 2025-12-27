<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Borrower;
use Illuminate\Http\Request;

class BorrowerController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        // List borrowers (basic public info)
        return response()->json(Borrower::select('borrower_id','id_number','full_name','email','department','trust_score','reputation_level','date_registered')->get());
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'id_number' => 'required|string|max:20|unique:borrowers',
            'full_name' => 'required|string|max:100',
            'email' => 'required|email|unique:borrowers',
            'password' => 'required|string|min:8',
            'department' => 'nullable|string|max:50',
            'contact_number' => 'nullable|string|max:15',
            'profile_image' => 'nullable|string|max:255',
        ]);

        $validated['password_hash'] = bcrypt($validated['password']);
        unset($validated['password']);

        $borrower = Borrower::create($validated);
        return response()->json($borrower->makeHidden(['password_hash']), 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $borrower = Borrower::findOrFail($id);
        $data = $borrower->makeHidden(['password_hash','remember_token'])->toArray();
        
        // Add computed metrics - use Approved status as completed borrows
        $completedBorrows = $borrower->requestItems()->where('request_status', 'Approved')->count();
        // Calculate on-time returns (requests that were completed/returned on or before end_date)
        $onTimeReturns = $borrower->requestItems()
            ->where('request_status', 'Approved')
            ->whereRaw('DATE(updated_at) <= DATE(end_date)')
            ->count();
        
        $data['total_completed_borrows'] = $completedBorrows;
        $data['on_time_returns'] = $onTimeReturns;
        $data['reliability_percentage'] = $completedBorrows > 0 
            ? round(($onTimeReturns / $completedBorrows) * 100) 
            : 0;
        
        return response()->json($data);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $auth = $request->user();
        if (!$auth || (int)$id !== $auth->borrower_id) return response()->json(['message' => 'Forbidden'], 403);
        $validated = $request->validate([
            'full_name' => ['sometimes','string','max:100'],
            'department' => ['nullable','string','max:50'],
            'contact_number' => ['nullable','string','max:15'],
            'profile_image' => ['nullable','string','max:255'],
        ]);
        $auth->update($validated);
        return response()->json($auth);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $auth = request()->user();
        if (!$auth || (int)$id !== $auth->borrower_id) return response()->json(['message' => 'Forbidden'], 403);

        $borrower = Borrower::findOrFail($id);
        $borrower->delete();
        return response()->json(['message' => 'Borrower deleted successfully']);
    }

    /**
     * Get recommendations for a borrower
     */
    public function recommendations(string $id)
    {
        $borrower = Borrower::findOrFail($id);
        
        // Get borrower's department
        $department = $borrower->department;
        
        // Get recently borrowed items
        $recentItemIds = $borrower->requestItems()
            ->where('request_status', 'Completed')
            ->with('item.category')
            ->orderByDesc('created_at')
            ->limit(5)
            ->get()
            ->pluck('item.category.category_id')
            ->filter()
            ->unique()
            ->toArray();

        // Build query for recommendations
        $query = \App\Models\Item::with(['owner', 'category'])
            ->where('status', 'Available')
            ->orWhere('status', 'Bidding');

        // If borrower has a department, prioritize items from same department
        if ($department) {
            $query->whereHas('owner', function ($q) use ($department) {
                $q->where('department', $department);
            });
        }

        // If borrower has recent borrows, prioritize same categories
        if (!empty($recentItemIds)) {
            $query->orWhereIn('category_id', $recentItemIds);
        }

        // Get trending items (items with most requests)
        $trendingItemIds = \App\Models\RequestItem::select('item_id')
            ->selectRaw('COUNT(*) as request_count')
            ->groupBy('item_id')
            ->orderByDesc('request_count')
            ->limit(10)
            ->pluck('item_id');

        if ($trendingItemIds->isNotEmpty()) {
            $query->orWhereIn('item_id', $trendingItemIds);
        }

        $recommendations = $query->orderByDesc('date_posted')->limit(10)->get();

        return response()->json($recommendations);
    }

    /**
     * Get trust score for a borrower
     */
    public function trustScore(string $id)
    {
        $borrower = Borrower::findOrFail($id);
        
        return response()->json([
            'borrower_id' => $borrower->borrower_id,
            'trust_score' => $borrower->trust_score ?? 0,
            'reputation_level' => $borrower->reputation_level ?? 'New',
            'total_completed_borrows' => $borrower->requestItems()->where('request_status', 'Completed')->count(),
            'on_time_returns' => $borrower->requestItems()
                ->where('request_status', 'Completed')
                ->whereColumn('returned_at', '<=', 'end_date')
                ->count(),
        ]);
    }

    /**
     * Upload profile image for a borrower
     */
    public function uploadProfileImage(Request $request, string $id)
    {
        try {
            $auth = $request->user();
            if (!$auth || (int)$id !== $auth->borrower_id) {
                return response()->json(['message' => 'Forbidden'], 403);
            }

            $validated = $request->validate([
                'profile_image' => ['required', 'image', 'max:5120'], // 5MB max
            ]);

            $borrower = Borrower::findOrFail($id);

            // Delete old profile image if exists
            if ($borrower->profile_image) {
                // Extract path from URL (handles various URL formats)
                $oldImagePath = preg_replace('#^https?://[^/]+/storage/#', '', $borrower->profile_image);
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

            // Update borrower profile image
            $borrower->profile_image = $profileImageUrl;
            $borrower->save();

            return response()->json($borrower->makeHidden(['password_hash', 'remember_token']));
        } catch (\Exception $e) {
            \Log::error('Profile image upload error: ' . $e->getMessage(), [
                'user_id' => $id,
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json(['message' => 'Failed to upload profile image: ' . $e->getMessage()], 500);
        }
    }
}
