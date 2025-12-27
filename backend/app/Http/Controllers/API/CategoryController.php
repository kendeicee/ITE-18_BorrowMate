<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\Request;

class CategoryController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        return response()->json(Category::orderBy('category_name')->get());
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $this->authorizeAction($request);
        $validated = $request->validate([
            'category_name' => ['required', 'string', 'max:100'],
        ]);
        $category = Category::create($validated);
        return response()->json($category, 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $category = Category::findOrFail($id);
        return response()->json($category);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $this->authorizeAction($request);
        $validated = $request->validate([
            'category_name' => ['required', 'string', 'max:100'],
        ]);
        $category = Category::findOrFail($id);
        $category->update($validated);
        return response()->json($category);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $category = Category::findOrFail($id);
        $category->delete();
        return response()->json(['message' => 'Deleted']);
    }

    private function authorizeAction(Request $request): void
    {
        // Only authenticated users can create/update categories; could be restricted to Owners/Admins if needed
        if (!$request->user()) {
            abort(401, 'Unauthorized');
        }
    }
}
