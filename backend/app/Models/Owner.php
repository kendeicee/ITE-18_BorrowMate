<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Laravel\Sanctum\HasApiTokens;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class Owner extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $primaryKey = 'owner_id';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'id_number',
        'full_name',
        'email',
        'password_hash',
        'department',
        'contact_number',
        'gcash_number',
        'profile_image',
        'trust_score',
        'date_registered',
        'reputation_level',
        'role_type',
        'verification_status',
        'active_items_count',
        'total_items_listed',
        'response_rate',
        'average_rating',
        'total_ratings_count',
        'total_earnings',
        'lending_history_score',
        'listing_fee_status',
        'business_hours',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [
        'password_hash',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'date_registered' => 'datetime',
            'average_rating' => 'decimal:2',
            'total_earnings' => 'decimal:2',
            'business_hours' => 'array',
        ];
    }

    public function getAuthPassword()
    {
        return $this->password_hash;
    }

    // Relationships
    public function items()
    {
        return $this->hasMany(Item::class, 'owner_id', 'owner_id');
    }

    public function postLikes()
    {
        return $this->hasMany(PostLike::class, 'owner_id', 'owner_id');
    }

    public function postComments()
    {
        return $this->hasMany(PostComment::class, 'owner_id', 'owner_id');
    }
}
