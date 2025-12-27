<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Borrower;
use App\Models\Owner;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        try {
            $validated = $request->validate([
                'id_number' => [
                    'required', 
                    'string', 
                    'max:20', 
                    'regex:/^\d{3}-\d{5}$/'
                ],
                'full_name' => [
                    'required', 
                    'string', 
                    'min:2',
                    'max:100',
                    'regex:/^[a-zA-Z\s\'-]+$/'
                ],
                'email' => [
                    'required', 
                    'email', 
                    'max:100', 
                    'regex:/^[^@\s]+@carsu\.edu\.ph$/i'
                ],
                'password' => [
                    'required', 
                    'string', 
                    'min:8'
                ],
                'department' => [
                    'required', 
                    'string', 
                    'max:100'
                ],
                'role_type' => [
                    'required', 
                    Rule::in(['Borrower', 'Owner', 'Both'])
                ],
                'contact_number' => [
                    'nullable', 
                    'string', 
                    'max:15',
                    'regex:/^(09|\+639)\d{9}$/'
                ],
            ], [
                'id_number.required' => 'ID Number is required',
                'id_number.regex' => 'ID Number must be in the format: 000-00000 (e.g., 202-12345)',
                'full_name.required' => 'Full name is required',
                'full_name.min' => 'Full name must be at least 2 characters long',
                'full_name.max' => 'Full name must not exceed 100 characters',
                'full_name.regex' => 'Full name can only contain letters, spaces, hyphens, and apostrophes',
                'email.required' => 'Email is required',
                'email.email' => 'Please enter a valid email address',
                'email.regex' => 'Only CarSU email addresses (@carsu.edu.ph) are allowed',
                'password.required' => 'Password is required',
                'password.min' => 'Password must be at least 8 characters long',
                'department.required' => 'Department is required',
                'role_type.required' => 'Please select a role type',
                'role_type.in' => 'Role type must be Borrower, Owner, or Both',
                'contact_number.regex' => 'Please enter a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX)',
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            Log::error('Registration validation failed', [
                'errors' => $e->errors(),
                'request_data' => $request->all()
            ]);
            return response()->json([
                'message' => 'Validation failed. Please check your input.',
                'errors' => $e->errors()
            ], 422);
        }

        $passwordHash = Hash::make($validated['password']);
        $roleType = $validated['role_type'];
        $userData = [
            'id_number' => $validated['id_number'],
            'full_name' => $validated['full_name'],
            'email' => $validated['email'],
            'password_hash' => $passwordHash,
            'department' => $validated['department'],
            'contact_number' => $validated['contact_number'] ?? null,
        ];

        $borrower = null;
        $owner = null;
        $token = null;
        $user = null;

        // Create borrower record if role is Borrower or Both
        if ($roleType === 'Borrower' || $roleType === 'Both') {
            // Check if email or id_number already exists in borrowers
            $existingBorrower = Borrower::where('email', $validated['email'])
                ->orWhere('id_number', $validated['id_number'])
                ->first();
            
            if ($existingBorrower) {
                return response()->json([
                    'message' => 'This email or ID number is already registered. Please use a different email or ID number, or try logging in instead.',
                    'errors' => [
                        'email' => ['This email is already registered'],
                        'id_number' => ['This ID number is already registered']
                    ]
                ], 422);
            }

            $borrower = new Borrower();
            $borrower->id_number = $userData['id_number'];
            $borrower->full_name = $userData['full_name'];
            $borrower->email = $userData['email'];
            $borrower->password_hash = $userData['password_hash'];
            $borrower->department = $userData['department'];
            $borrower->contact_number = $userData['contact_number'];
            $borrower->role_type = $roleType === 'Both' ? 'Both' : 'Borrower';
            $borrower->save();

            $token = $borrower->createToken('api')->plainTextToken;
            $user = $borrower;
        }

        // Create owner record if role is Owner or Both
        if ($roleType === 'Owner' || $roleType === 'Both') {
            // Check if email or id_number already exists in owners
            $existingOwner = Owner::where('email', $validated['email'])
                ->orWhere('id_number', $validated['id_number'])
                ->first();
            
            if ($existingOwner) {
                return response()->json([
                    'message' => 'This email or ID number is already registered. Please use a different email or ID number, or try logging in instead.',
                    'errors' => [
                        'email' => ['This email is already registered'],
                        'id_number' => ['This ID number is already registered']
                    ]
                ], 422);
            }

            $owner = new Owner();
            $owner->id_number = $userData['id_number'];
            $owner->full_name = $userData['full_name'];
            $owner->email = $userData['email'];
            $owner->password_hash = $userData['password_hash'];
            $owner->department = $userData['department'];
            $owner->contact_number = $userData['contact_number'];
            $owner->role_type = $roleType === 'Both' ? 'Both' : 'Owner';
            $owner->save();

            // If Owner only, use owner token; if Both, keep borrower token
            if ($roleType === 'Owner') {
                $token = $owner->createToken('api')->plainTextToken;
                $user = $owner;
            }
        }

        if (!$token || !$user) {
            Log::error('Registration failed: Missing token or user', [
                'role_type' => $roleType,
                'borrower' => $borrower ? $borrower->borrower_id : null,
                'owner' => $owner ? $owner->owner_id : null,
            ]);
            return response()->json([
                'message' => 'Registration failed: Unable to create user account'
            ], 500);
        }

        Log::info('Registration successful', [
            'email' => $user->email,
            'role_type' => $roleType,
        ]);

        return response()->json([
            'message' => 'Registration successful',
            'token' => $token,
            'user' => $user,
            'role_type' => $roleType,
        ], 201);
    }

    public function login(Request $request)
    {
        $credentials = $request->validate([
            'id_number' => ['required_without:email'],
            'email' => [
                'required_without:id_number', 
                'email',
                'regex:/^[^@\s]+@carsu\.edu\.ph$/i'
            ],
            'password' => ['required', 'string'],
            'role' => ['required', Rule::in(['borrower', 'owner'])],
        ], [
            'email.required_without' => 'Email or ID Number is required',
            'email.email' => 'Please enter a valid email address',
            'email.regex' => 'Only CarSU email addresses (@carsu.edu.ph) are allowed',
            'password.required' => 'Password is required',
            'role.required' => 'Please select a role',
            'role.in' => 'Role must be either borrower or owner',
        ]);

        $role = $credentials['role'];
        $user = null;
        $token = null;

        // Authenticate against the selected role's table
        if ($role === 'borrower') {
            $borrowerQuery = Borrower::query();
            if (!empty($credentials['id_number'])) {
                $borrowerQuery->where('id_number', $credentials['id_number']);
            } else {
                $borrowerQuery->where('email', $credentials['email']);
            }
            $borrower = $borrowerQuery->first();

            if (!$borrower) {
                return response()->json([
                    'message' => 'Invalid email or password. Please check your credentials and try again.',
                    'error_type' => 'invalid_credentials'
                ], 401);
            }
            
            // Check if password is correct
            if (!Hash::check($credentials['password'], $borrower->password_hash)) {
                // Check if this might be a Google account (has Google profile image)
                $isGoogleAccount = $borrower->profile_image && 
                                  (str_contains($borrower->profile_image, 'googleusercontent.com') || 
                                   str_contains($borrower->profile_image, 'google.com'));
                
                if ($isGoogleAccount) {
                    return response()->json([
                        'message' => 'This account was created with Google. Please use "Sign in with Google" to log in, or set a password in your profile settings.',
                        'is_google_account' => true,
                        'error_type' => 'google_account'
                    ], 401);
                }
                return response()->json([
                    'message' => 'Invalid email or password. Please check your credentials and try again.',
                    'error_type' => 'invalid_credentials'
                ], 401);
            }

            $token = $borrower->createToken('api')->plainTextToken;
            $user = $borrower;
        } else {
            $ownerQuery = Owner::query();
            if (!empty($credentials['id_number'])) {
                $ownerQuery->where('id_number', $credentials['id_number']);
            } else {
                $ownerQuery->where('email', $credentials['email']);
            }
            $owner = $ownerQuery->first();

            if (!$owner) {
                return response()->json([
                    'message' => 'Invalid email or password. Please check your credentials and try again.',
                    'error_type' => 'invalid_credentials'
                ], 401);
            }
            
            // Check if password is correct
            if (!Hash::check($credentials['password'], $owner->password_hash)) {
                // Check if this might be a Google account (has Google profile image)
                $isGoogleAccount = $owner->profile_image && 
                                  (str_contains($owner->profile_image, 'googleusercontent.com') || 
                                   str_contains($owner->profile_image, 'google.com'));
                
                if ($isGoogleAccount) {
                    return response()->json([
                        'message' => 'This account was created with Google. Please use "Sign in with Google" to log in, or set a password in your profile settings.',
                        'is_google_account' => true,
                        'error_type' => 'google_account'
                    ], 401);
                }
                return response()->json([
                    'message' => 'Invalid email or password. Please check your credentials and try again.',
                    'error_type' => 'invalid_credentials'
                ], 401);
            }

            $token = $owner->createToken('api')->plainTextToken;
            $user = $owner;
        }

        // If user can log in with email/password, password is definitely set
        // Add password_set flag to user object
        $user->password_set = true;

        return response()->json([
            'message' => 'Login successful',
            'token' => $token,
            'user' => $user,
            'role' => $role,
        ]);
    }

    public function me(Request $request)
    {
        $user = $request->user();
        
        if (!$user) {
            return response()->json([
                'message' => 'Unauthenticated.'
            ], 401);
        }
        
        // Normalize profile_image URL if it exists and is missing the port
        if ($user->profile_image && str_contains($user->profile_image, 'http://localhost/storage/') && !str_contains($user->profile_image, ':8000')) {
            // Fix old URLs that are missing the port
            $baseUrl = $request->getSchemeAndHttpHost();
            $imagePath = str_replace('http://localhost/storage/', '', $user->profile_image);
            $user->profile_image = $baseUrl . '/storage/' . $imagePath;
            
            // Update the database with the corrected URL
            $user->save();
        }
        
        return response()->json($user);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();
        return response()->json(['message' => 'Logged out']);
    }

    public function googleLogin(Request $request)
    {
        $validated = $request->validate([
            'code' => ['nullable', 'string'],
            'token' => ['nullable', 'string'],
            'role_type' => ['nullable', Rule::in(['Borrower', 'Owner', 'Both'])],
            'redirect_uri' => ['nullable', 'string', 'url'], // Allow frontend to specify redirect URI
        ]);

        $code = $validated['code'] ?? null;
        $accessToken = $validated['token'] ?? null;
        $roleType = $validated['role_type'] ?? 'Both';
        $redirectUri = $validated['redirect_uri'] ?? null; // Use frontend-provided redirect URI if available

        try {
            // If we have a code, exchange it for tokens
            if ($code) {
                $clientId = env('GOOGLE_CLIENT_ID');
                $clientSecret = env('GOOGLE_CLIENT_SECRET');
                // Use frontend-provided redirect URI if available, otherwise fall back to env or default
                // The redirect URI MUST match exactly what was used in the initial OAuth request
                $redirectUri = $redirectUri ?? env('GOOGLE_REDIRECT_URI', 'http://localhost:3000');
                
                // Log for debugging (don't log full URI in production)
                \Log::info('Google OAuth redirect URI', [
                    'uri' => $redirectUri,
                    'source' => $redirectUri ? 'frontend' : (env('GOOGLE_REDIRECT_URI') ? 'env' : 'default'),
                ]);

                if (!$clientId || !$clientSecret) {
                    return response()->json([
                        'message' => 'Google OAuth not configured. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your .env file.'
                    ], 500);
                }

                \Log::info('Exchanging Google OAuth code', [
                    'redirect_uri' => $redirectUri,
                    'client_id' => substr($clientId, 0, 20) . '...',
                    'code_length' => strlen($code),
                ]);

                $tokenResponse = Http::asForm()->post('https://oauth2.googleapis.com/token', [
                    'code' => $code,
                    'client_id' => $clientId,
                    'client_secret' => $clientSecret,
                    'redirect_uri' => $redirectUri,
                    'grant_type' => 'authorization_code',
                ]);

                if (!$tokenResponse->successful()) {
                    $errorDetails = $tokenResponse->json();
                    $statusCode = $tokenResponse->status();
                    \Log::error('Google OAuth token exchange failed', [
                        'response' => $errorDetails,
                        'status' => $statusCode,
                        'code' => $code ? substr($code, 0, 20) . '...' : 'none',
                    ]);
                    
                    $errorMessage = 'Failed to exchange authorization code';
                    if (isset($errorDetails['error'])) {
                        if ($errorDetails['error'] === 'invalid_grant') {
                            $errorMessage = 'Authorization code has expired or already been used. Please try signing up again.';
                        } elseif ($errorDetails['error'] === 'redirect_uri_mismatch') {
                            $errorMessage = 'Redirect URI mismatch. Please check your Google OAuth configuration.';
                        } else {
                            $errorMessage = $errorDetails['error_description'] ?? $errorDetails['error'];
                        }
                    }
                    
                    return response()->json([
                        'message' => $errorMessage,
                        'error' => $errorDetails['error'] ?? 'Unknown error',
                        'error_description' => $errorDetails['error_description'] ?? null,
                    ], $statusCode);
                }

                $accessToken = $tokenResponse->json()['access_token'];
            }

            if (!$accessToken) {
                return response()->json(['message' => 'No authorization code or token provided'], 400);
            }

            // Get user info from Google
            $userResponse = Http::withToken($accessToken)->get('https://www.googleapis.com/oauth2/v2/userinfo');

            if (!$userResponse->successful()) {
                return response()->json(['message' => 'Failed to get user info from Google'], 400);
            }

            $googleUser = $userResponse->json();

            // Validate email domain
            if (!str_ends_with(strtolower($googleUser['email'] ?? ''), '@carsu.edu.ph')) {
                return response()->json(['message' => 'Only CarSU email addresses are allowed'], 403);
            }

            // Find or create user
            $borrower = Borrower::where('email', $googleUser['email'])->first();
            $owner = Owner::where('email', $googleUser['email'])->first();
            $token = null;
            $user = null;
            $isNewUser = false;

            // If user exists in either table, use existing record
            if ($borrower) {
                // Existing borrower - check if owner record exists
                if (!$owner && ($roleType === 'Owner' || $roleType === 'Both')) {
                    // Create owner record for existing borrower
                    try {
                        $owner = Owner::create([
                            'id_number' => $borrower->id_number, // Use same ID number if exists
                            'full_name' => $borrower->full_name,
                            'email' => $borrower->email,
                            'password_hash' => $borrower->password_hash,
                            'department' => $borrower->department,
                            'role_type' => $roleType,
                            'trust_score' => $borrower->trust_score,
                            'reputation_level' => $borrower->reputation_level,
                            'profile_image' => $borrower->profile_image,
                            'date_registered' => $borrower->date_registered,
                        ]);
                    } catch (\Exception $e) {
                        \Log::error('Failed to create owner for existing borrower', [
                            'error' => $e->getMessage(),
                            'email' => $borrower->email,
                        ]);
                    }
                }
                $token = $borrower->createToken('api')->plainTextToken;
                $user = $borrower;
            } else if ($owner && !$borrower) {
                // Owner exists but not borrower - create borrower record
                try {
                    $borrower = Borrower::create([
                        'id_number' => $owner->id_number,
                        'full_name' => $owner->full_name,
                        'email' => $owner->email,
                        'password_hash' => $owner->password_hash,
                        'department' => $owner->department,
                        'role_type' => $roleType,
                        'trust_score' => $owner->trust_score,
                        'reputation_level' => $owner->reputation_level,
                        'profile_image' => $owner->profile_image,
                        'date_registered' => $owner->date_registered,
                    ]);
                    $token = $borrower->createToken('api')->plainTextToken;
                    $user = $borrower;
                } catch (\Exception $e) {
                    \Log::error('Failed to create borrower for existing owner', [
                        'error' => $e->getMessage(),
                        'email' => $owner->email,
                    ]);
                    // Fall back to owner
                    $token = $owner->createToken('api')->plainTextToken;
                    $user = $owner;
                }
            } else if (!$borrower && !$owner) {
                $isNewUser = true;
                try {
                    // Create new borrower (id_number is null for Google sign-ups)
                    $borrowerData = [
                        'id_number' => null, // No ID number for Google sign-ups
                        'full_name' => $googleUser['name'] ?? 'Google User',
                        'email' => $googleUser['email'],
                        'password_hash' => Hash::make(uniqid()), // Random password since using OAuth
                        'department' => null, // Will be filled in completion form
                        'role_type' => $roleType,
                        'trust_score' => 0,
                        'reputation_level' => 'Bronze',
                        'profile_image' => $googleUser['picture'] ?? null, // Store Google profile picture
                        'date_registered' => now(), // Explicitly set date_registered
                    ];
                    
                    \Log::info('Creating borrower with data:', array_merge($borrowerData, ['password_hash' => '[HIDDEN]']));
                    $borrower = Borrower::create($borrowerData);

                    // Create owner record if role is Owner or Both
                    if ($roleType === 'Owner' || $roleType === 'Both') {
                        $ownerData = [
                            'id_number' => null, // No ID number for Google sign-ups
                            'full_name' => $googleUser['name'] ?? 'Google User',
                            'email' => $googleUser['email'],
                            'password_hash' => Hash::make(uniqid()),
                            'department' => null,
                            'role_type' => $roleType,
                            'trust_score' => 0,
                            'reputation_level' => 'Bronze',
                            'profile_image' => $googleUser['picture'] ?? null, // Store Google profile picture
                            'date_registered' => now(), // Explicitly set date_registered
                        ];
                        
                        \Log::info('Creating owner with data:', $ownerData);
                        $owner = Owner::create($ownerData);
                    }

                    $token = $borrower->createToken('api')->plainTextToken;
                    $user = $borrower;
                } catch (\Exception $e) {
                    \Log::error('Failed to create Google user', [
                        'error' => $e->getMessage(),
                        'trace' => $e->getTraceAsString(),
                        'file' => $e->getFile(),
                        'line' => $e->getLine(),
                        'email' => $googleUser['email'] ?? 'unknown',
                        'role_type' => $roleType,
                    ]);
                    return response()->json([
                        'message' => 'Failed to create account',
                        'error' => config('app.debug') ? $e->getMessage() : 'An error occurred during account creation. Please try again.',
                        'details' => config('app.debug') ? [
                            'file' => $e->getFile(),
                            'line' => $e->getLine(),
                        ] : null,
                    ], 500);
                }
            } else {
                // Existing user - just generate token
                $token = $borrower->createToken('api')->plainTextToken;
                $user = $borrower;
            }

            // Return both borrower and owner records if they exist
            $responseData = [
                'message' => 'Google login successful',
                'token' => $token,
                'user' => $user, // Borrower record
                'owner' => $owner, // Owner record (null if doesn't exist)
                'is_new_user' => $isNewUser,
            ];
            
            // Add is_complete based on which record exists
            if ($user) {
                $responseData['is_complete'] = $this->isAccountComplete($user);
            } elseif ($owner) {
                $responseData['is_complete'] = $this->isAccountComplete($owner);
            }
            
            return response()->json($responseData);
        } catch (\Exception $e) {
            Log::error('Google authentication exception', [
                'message' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine()
            ]);
            
            $errorMessage = 'Google authentication failed';
            $errorDetails = $e->getMessage();
            
            // Provide more specific error messages
            if (str_contains($errorDetails, 'redirect_uri_mismatch')) {
                $errorMessage = 'Redirect URI mismatch. Please check your Google OAuth configuration.';
            } elseif (str_contains($errorDetails, 'invalid_client')) {
                $errorMessage = 'Invalid Google OAuth credentials. Please check your Client ID and Client Secret.';
            } elseif (str_contains($errorDetails, 'invalid_grant')) {
                $errorMessage = 'Invalid authorization code. Please try again.';
            }
            
            return response()->json([
                'message' => $errorMessage,
                'error' => config('app.debug') ? $errorDetails : 'An error occurred during authentication'
            ], 500);
        }
    }

    /**
     * Check if account is complete (has id_number and department)
     */
    private function isAccountComplete($user)
    {
        return !empty($user->id_number) && !empty($user->department);
    }

    /**
     * Complete account information for Google sign-ups
     */
    public function completeAccount(Request $request)
    {
        $user = $request->user();
        
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $validated = $request->validate([
            'id_number' => ['required', 'string', 'max:20', 'regex:/^\d{3}-\d{5}$/'],
            'department' => ['required', 'string', 'max:100'],
            'contact_number' => ['nullable', 'string', 'max:15'],
        ]);

        // Check if id_number already exists in borrowers
        $existingBorrower = Borrower::where('id_number', $validated['id_number'])
            ->where('borrower_id', '!=', $user->borrower_id ?? 0)
            ->first();
        
        if ($existingBorrower) {
            return response()->json([
                'message' => 'ID number already registered'
            ], 422);
        }

        // Check if id_number already exists in owners
        $existingOwner = Owner::where('id_number', $validated['id_number'])
            ->where('owner_id', '!=', $user->owner_id ?? 0)
            ->first();
        
        if ($existingOwner) {
            return response()->json([
                'message' => 'ID number already registered'
            ], 422);
        }

        // Update borrower
        if (isset($user->borrower_id)) {
            $user->id_number = $validated['id_number'];
            $user->department = $validated['department'];
            if (isset($validated['contact_number'])) {
                $user->contact_number = $validated['contact_number'];
            }
            $user->save();
        }

        // Update owner if exists
        $owner = Owner::where('email', $user->email)->first();
        if ($owner) {
            $owner->id_number = $validated['id_number'];
            $owner->department = $validated['department'];
            if (isset($validated['contact_number'])) {
                $owner->contact_number = $validated['contact_number'];
            }
            $owner->save();
        }

        return response()->json([
            'message' => 'Account completed successfully',
            'user' => $user->fresh(),
            'is_complete' => $this->isAccountComplete($user->fresh()),
        ]);
    }

    /**
     * Set password for Google sign-up accounts
     */
    public function setPassword(Request $request)
    {
        $user = $request->user();
        
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $validated = $request->validate([
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'password_confirmation' => ['required', 'string'],
        ]);

        try {
            // Get the email from the authenticated user
            $email = $user->email;
            
            if (!$email) {
                return response()->json([
                    'message' => 'User email not found'
                ], 400);
            }
            
            // Update password for borrower if exists
            $borrower = Borrower::where('email', $email)->first();
            if ($borrower) {
                $borrower->password_hash = Hash::make($validated['password']);
                $borrower->save();
            }
            
            // Update password for owner if exists
            $owner = Owner::where('email', $email)->first();
            if ($owner) {
                $owner->password_hash = Hash::make($validated['password']);
                $owner->save();
            }

            if (!$borrower && !$owner) {
                return response()->json([
                    'message' => 'User account not found'
                ], 404);
            }

            // Return updated user data with password_set flag
            $updatedBorrower = $borrower ? Borrower::where('email', $email)->first() : null;
            $updatedOwner = $owner ? Owner::where('email', $email)->first() : null;
            
            $updatedUser = $updatedBorrower ?? $updatedOwner;
            if ($updatedUser) {
                $updatedUser->password_set = true;
            }
            
            return response()->json([
                'message' => 'Password set successfully. You can now log in with your email and password.',
                'user' => $updatedUser,
            ]);
        } catch (\Exception $e) {
            \Log::error('Failed to set password', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'email' => $user->email ?? 'unknown',
            ]);
            
            return response()->json([
                'message' => 'Failed to set password',
                'error' => config('app.debug') ? $e->getMessage() : 'An error occurred'
            ], 500);
        }
    }

    /**
     * Request password reset - sends OTP to email
     */
    public function requestPasswordReset(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:100'],
        ]);

        $email = $validated['email'];

        // Check if user exists in either borrowers or owners table
        $borrower = Borrower::where('email', $email)->first();
        $owner = Owner::where('email', $email)->first();

        if (!$borrower && !$owner) {
            // Don't reveal if email exists or not for security
            return response()->json([
                'message' => 'If the email exists, an OTP has been sent.'
            ], 200);
        }

        // Generate 6-digit OTP
        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $expiresAt = now()->addMinutes(10); // OTP expires in 10 minutes

        try {
            // Delete any existing OTPs for this email
            DB::table('password_reset_otps')
                ->where('email', $email)
                ->where('verified', false)
                ->delete();

            // Store OTP
            DB::table('password_reset_otps')->insert([
                'email' => $email,
                'otp' => Hash::make($otp),
                'expires_at' => $expiresAt,
                'verified' => false,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        } catch (\Exception $e) {
            \Log::error('Failed to store password reset OTP', [
                'email' => $email,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            
            // Check if table doesn't exist
            if (str_contains($e->getMessage(), "doesn't exist") || str_contains($e->getMessage(), 'Base table or view not found')) {
                return response()->json([
                    'message' => 'Password reset feature is not configured. Please run migrations: php artisan migrate',
                    'error' => 'Database table missing'
                ], 500);
            }
            
            return response()->json([
                'message' => 'Failed to process password reset request. Please try again later.',
                'error' => config('app.debug') ? $e->getMessage() : 'Database error'
            ], 500);
        }

        // Send OTP via email
        try {
            $userName = $borrower ? $borrower->full_name : $owner->full_name;
            
            // Always log the OTP for debugging (especially useful when MAIL_MAILER=log)
            \Log::info('Password reset OTP generated', [
                'email' => $email,
                'otp' => $otp, // Log the actual OTP for development
                'expires_at' => $expiresAt->toDateTimeString(),
            ]);
            
            // Send OTP email
            $emailBody = "Hello {$userName},\n\n";
            $emailBody .= "You requested to reset your password for your BorrowMate account.\n\n";
            $emailBody .= "Your password reset OTP is: {$otp}\n\n";
            $emailBody .= "This OTP will expire in 10 minutes.\n\n";
            $emailBody .= "If you didn't request this password reset, please ignore this email.\n\n";
            $emailBody .= "Best regards,\nBorrowMate Team";
            
            Mail::raw($emailBody, function ($message) use ($email, $userName) {
                $message->to($email)
                        ->subject('BorrowMate - Password Reset OTP');
            });

            \Log::info('Password reset OTP email sent', ['email' => $email]);
        } catch (\Exception $e) {
            \Log::error('Failed to send password reset OTP', [
                'email' => $email,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            
            // Still return success to not reveal if email exists
            // But include OTP in response for development if mail fails
            $response = [
                'message' => 'If the email exists, an OTP has been sent.',
            ];
            
            // In development, include OTP in response if email sending fails
            if (config('app.debug') && config('mail.default') === 'log') {
                $response['otp'] = $otp; // Include OTP in response for development
                $response['note'] = 'Email is set to log mode. Check storage/logs/laravel.log for the OTP.';
            }
            
            return response()->json($response, 200);
        }

        $response = [
            'message' => 'If the email exists, an OTP has been sent.',
            'expires_in' => 600, // 10 minutes in seconds
        ];
        
        // In development with log mailer, include OTP in response for easier testing
        if (config('app.debug') && config('mail.default') === 'log') {
            $response['otp'] = $otp; // Include OTP in response for development
            $response['note'] = 'Email is set to log mode. Check storage/logs/laravel.log for the OTP.';
        }
        
        return response()->json($response);
    }

    /**
     * Verify OTP for password reset
     */
    public function verifyPasswordResetOtp(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:100'],
            'otp' => ['required', 'string', 'size:6'],
        ]);

        $email = $validated['email'];
        $otp = $validated['otp'];

        // Find unverified OTP for this email
        $otpRecord = DB::table('password_reset_otps')
            ->where('email', $email)
            ->where('verified', false)
            ->where('expires_at', '>', now())
            ->orderBy('created_at', 'desc')
            ->first();

        if (!$otpRecord) {
            return response()->json([
                'message' => 'Invalid or expired OTP'
            ], 400);
        }

        // Verify OTP
        if (!Hash::check($otp, $otpRecord->otp)) {
            return response()->json([
                'message' => 'Invalid OTP'
            ], 400);
        }

        // Mark OTP as verified
        DB::table('password_reset_otps')
            ->where('id', $otpRecord->id)
            ->update(['verified' => true]);

        // Generate a reset token for the next step
        $resetToken = Str::random(64);
        
        // Store reset token (we'll use the same table but mark it differently)
        DB::table('password_reset_otps')
            ->where('id', $otpRecord->id)
            ->update([
                'otp' => Hash::make($resetToken), // Reuse otp column to store reset token
                'verified' => true,
            ]);

        return response()->json([
            'message' => 'OTP verified successfully',
            'reset_token' => $resetToken,
        ]);
    }

    /**
     * Reset password with verified OTP token
     */
    public function resetPassword(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:100'],
            'reset_token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'password_confirmation' => ['required', 'string'],
        ]);

        $email = $validated['email'];
        $resetToken = $validated['reset_token'];

        // Find verified OTP record with matching reset token
        $otpRecord = DB::table('password_reset_otps')
            ->where('email', $email)
            ->where('verified', true)
            ->where('expires_at', '>', now())
            ->orderBy('created_at', 'desc')
            ->first();

        if (!$otpRecord) {
            return response()->json([
                'message' => 'Invalid or expired reset token'
            ], 400);
        }

        // Verify reset token
        if (!Hash::check($resetToken, $otpRecord->otp)) {
            return response()->json([
                'message' => 'Invalid reset token'
            ], 400);
        }

        // Update password for borrower if exists
        $borrower = Borrower::where('email', $email)->first();
        if ($borrower) {
            $borrower->password_hash = Hash::make($validated['password']);
            $borrower->save();
        }

        // Update password for owner if exists
        $owner = Owner::where('email', $email)->first();
        if ($owner) {
            $owner->password_hash = Hash::make($validated['password']);
            $owner->save();
        }

        // Delete the used OTP record
        DB::table('password_reset_otps')
            ->where('id', $otpRecord->id)
            ->delete();

        return response()->json([
            'message' => 'Password reset successfully. You can now log in with your new password.',
        ]);
    }

    /**
     * Change password for authenticated users
     */
    public function changePassword(Request $request)
    {
        $user = $request->user();
        
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'password_confirmation' => ['required', 'string'],
        ]);

        try {
            // Get the email from the authenticated user
            $email = $user->email;
            
            if (!$email) {
                return response()->json([
                    'message' => 'User email not found'
                ], 400);
            }

            // Verify current password
            $borrower = Borrower::where('email', $email)->first();
            $owner = Owner::where('email', $email)->first();
            
            $currentUser = $borrower ?? $owner;
            
            if (!$currentUser) {
                return response()->json([
                    'message' => 'User account not found'
                ], 404);
            }

            // Check current password
            if (!Hash::check($validated['current_password'], $currentUser->password_hash)) {
                return response()->json([
                    'message' => 'Current password is incorrect'
                ], 400);
            }

            // Check if new password is different from current
            if (Hash::check($validated['password'], $currentUser->password_hash)) {
                return response()->json([
                    'message' => 'New password must be different from current password'
                ], 400);
            }

            // Update password for borrower if exists
            if ($borrower) {
                $borrower->password_hash = Hash::make($validated['password']);
                $borrower->save();
            }
            
            // Update password for owner if exists
            if ($owner) {
                $owner->password_hash = Hash::make($validated['password']);
                $owner->save();
            }

            return response()->json([
                'message' => 'Password changed successfully.',
            ]);
        } catch (\Exception $e) {
            \Log::error('Failed to change password', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'email' => $user->email ?? 'unknown',
            ]);
            
            return response()->json([
                'message' => 'Failed to change password',
                'error' => config('app.debug') ? $e->getMessage() : 'An error occurred'
            ], 500);
        }
    }
}
