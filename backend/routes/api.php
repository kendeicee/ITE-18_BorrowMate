<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\API\AuthController;
use App\Http\Controllers\API\BorrowerController;
use App\Http\Controllers\API\OwnerController;
use App\Http\Controllers\API\CategoryController;
use App\Http\Controllers\API\ItemController;
use App\Http\Controllers\API\RequestItemController;
use App\Http\Controllers\API\RequestedUnlistedItemController;
use App\Http\Controllers\API\BiddingController;
use App\Http\Controllers\API\PaymentController;
use App\Http\Controllers\API\MessageController;
use App\Http\Controllers\API\NotificationController;
use App\Http\Controllers\API\PostLikeController;
use App\Http\Controllers\API\PostCommentController;
use App\Http\Controllers\API\CommunityPostController;

Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register']);
    Route::post('login', [AuthController::class, 'login']);
    Route::post('google', [AuthController::class, 'googleLogin']);
    Route::post('password/reset-request', [AuthController::class, 'requestPasswordReset']);
    Route::post('password/verify-otp', [AuthController::class, 'verifyPasswordResetOtp']);
    Route::post('password/reset', [AuthController::class, 'resetPassword']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('auth/me', [AuthController::class, 'me']);
    Route::post('auth/logout', [AuthController::class, 'logout']);
    Route::post('auth/complete-account', [AuthController::class, 'completeAccount']);
    Route::post('auth/set-password', [AuthController::class, 'setPassword']);
    Route::post('auth/change-password', [AuthController::class, 'changePassword']);

    Route::apiResource('borrowers', BorrowerController::class);
    Route::get('borrowers/{id}/recommendations', [BorrowerController::class, 'recommendations']);
    Route::get('borrowers/{id}/trust-score', [BorrowerController::class, 'trustScore']);
    Route::post('borrowers/{id}/upload-profile-image', [BorrowerController::class, 'uploadProfileImage']);

    Route::apiResource('owners', OwnerController::class);
    Route::post('owners/{id}/upload-profile-image', [OwnerController::class, 'uploadProfileImage']);
    Route::apiResource('categories', CategoryController::class);
    
    Route::apiResource('items', ItemController::class);
    Route::get('items/trending', [ItemController::class, 'trending']);
    
    Route::apiResource('request-items', RequestItemController::class);
    Route::apiResource('requested-unlisted-items', RequestedUnlistedItemController::class);
    
    // Post likes and comments
    Route::post('posts/{postId}/like', [PostLikeController::class, 'toggle']);
    Route::get('posts/{postId}/is-liked', [PostLikeController::class, 'isLiked']);
    Route::get('posts/{postId}/likes-count', [PostLikeController::class, 'getLikesCount']);
    Route::get('posts/{postId}/comments', [PostCommentController::class, 'index']);
    Route::post('posts/{postId}/comments', [PostCommentController::class, 'store']);
    Route::put('comments/{commentId}', [PostCommentController::class, 'update']);
    Route::delete('comments/{commentId}', [PostCommentController::class, 'destroy']);
    
    // Community post to rental conversion
    Route::get('community-posts/{postId}/owners/{ownerId}/check-item', [CommunityPostController::class, 'checkOwnerItem']);
    Route::post('community-posts/{postId}/owners/{ownerId}/request-list', [CommunityPostController::class, 'requestOwnerToListItem']);
    
    Route::apiResource('biddings', BiddingController::class);
    Route::apiResource('payments', PaymentController::class);
    Route::apiResource('messages', MessageController::class);
    Route::post('messages/mark-as-read', [MessageController::class, 'markAsRead']);
    
    // Notifications
    Route::get('notifications', [NotificationController::class, 'index']);
    Route::put('notifications/{id}', [NotificationController::class, 'update']);
    Route::put('notifications/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::get('notifications/unread-count', [NotificationController::class, 'unreadCount']);
});



