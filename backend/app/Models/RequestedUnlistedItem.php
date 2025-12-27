<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class RequestedUnlistedItem extends Model
{
    use HasFactory;
    protected $primaryKey = 'unlisted_request_id';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'requester_id',
        'item_name',
        'description',
        'category',
        'needed_from',
        'needed_until',
        'request_status',
        'date_requested',
        'image_url',
        'budget',
    ];

    public function requester()
    {
        return $this->belongsTo(Borrower::class, 'requester_id', 'borrower_id');
    }
    
    // Alias for consistency
    public function borrower()
    {
        return $this->requester();
    }

    public function payments()
    {
        return $this->hasMany(Payment::class, 'unlisted_request_id', 'unlisted_request_id');
    }

    public function likes()
    {
        return $this->hasMany(PostLike::class, 'post_id', 'unlisted_request_id');
    }

    public function comments()
    {
        return $this->hasMany(PostComment::class, 'post_id', 'unlisted_request_id')->orderBy('created_at', 'asc');
    }
}
