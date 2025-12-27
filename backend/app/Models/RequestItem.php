<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class RequestItem extends Model
{
    use HasFactory;
    protected $table = 'request_item';
    protected $primaryKey = 'request_id';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'borrower_id',
        'item_id',
        'start_date',
        'end_date',
        'request_status',
        'date_requested',
        'borrower_rating',
        'owner_rating',
        'feedback_comment',
        'pickup_instructions',
        'community_post_id',
    ];

    protected $casts = [
        'date_requested' => 'datetime',
        'start_date' => 'date',
        'end_date' => 'date',
    ];

    public function borrower()
    {
        return $this->belongsTo(Borrower::class, 'borrower_id', 'borrower_id');
    }

    public function item()
    {
        return $this->belongsTo(Item::class, 'item_id', 'item_id');
    }

    public function payments()
    {
        return $this->hasMany(Payment::class, 'request_id', 'request_id');
    }
}
