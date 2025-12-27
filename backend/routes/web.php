<?php

use Illuminate\Support\Facades\Route;

/**
 * SPA entrypoint: serve the built React app from the Laravel public directory.
 *
 * - In development you should access the frontend via Vite (http://localhost:3000),
 *   which proxies /api calls to the Laravel backend.
 * - In production, the React build (from frontend/) is output to backend/public,
 *   and these routes return that index.html so the SPA can handle client-side routing.
 */
Route::get('/', function () {
    $indexPath = public_path('index.html');

    if (file_exists($indexPath)) {
        return file_get_contents($indexPath);
    }

    // Fallback to the default Laravel welcome view if the SPA hasn't been built yet.
    return view('welcome');
});

// Named login route to satisfy Laravel auth middleware; SPA handles the actual UI.
Route::get('/login', function () {
    $indexPath = public_path('index.html');

    if (file_exists($indexPath)) {
        return file_get_contents($indexPath);
    }

    return redirect('/');
})->name('login');

// Catch-all route for SPA client-side routing (excluding /api/* which is handled by api.php).
Route::get('/{any}', function () {
    $indexPath = public_path('index.html');

    if (file_exists($indexPath)) {
        return file_get_contents($indexPath);
    }

    return redirect('/');
})->where('any', '^(?!api).*$');
