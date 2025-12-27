<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Laravel\Sanctum\HasApiTokens;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class Borrower extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $primaryKey = 'borrower_id';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'id_number',
        'full_name',
        'email',
        'password_hash',
        'department',
        'contact_number',
        'profile_image',
        'trust_score',
        'date_registered',
        'reputation_level',
        'role_type',
        'borrowing_limit',
        'active_borrows_count',
        'total_borrows_count',
        'late_returns_count',
        'penalty_count',
        'borrowing_history_score',
        'preferred_categories',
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
            'preferred_categories' => 'array',
        ];
    }

    public function getAuthPassword()
    {
        return $this->password_hash;
    }

    // Relationships
    public function requestItems()
    {
        return $this->hasMany(RequestItem::class, 'borrower_id', 'borrower_id');
    }

    public function requestedUnlistedItems()
    {
        return $this->hasMany(RequestedUnlistedItem::class, 'requester_id', 'borrower_id');
    }

    public function sentMessages()
    {
        return $this->hasMany(Message::class, 'sender_id', 'borrower_id');
    }

    public function receivedMessages()
    {
        return $this->hasMany(Message::class, 'receiver_id', 'borrower_id');
    }
}
