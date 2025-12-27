<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Payment extends Model
{
    use HasFactory;
    protected $primaryKey = 'payment_id';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'borrower_id',
        'owner_id',
        'item_id',
        'request_id',
        'unlisted_request_id',
        'amount',
        'payment_method',
        'proof_photo_url',
        'payment_type',
        'payment_status',
        'date_paid',
    ];

    protected $casts = [
        'date_paid' => 'datetime',
    ];

    public function borrower()
    {
        return $this->belongsTo(Borrower::class, 'borrower_id', 'borrower_id');
    }

    public function owner()
    {
        return $this->belongsTo(Owner::class, 'owner_id', 'owner_id');
    }

    public function item()
    {
        return $this->belongsTo(Item::class, 'item_id', 'item_id');
    }

    public function requestItem()
    {
        return $this->belongsTo(RequestItem::class, 'request_id', 'request_id');
    }

    public function requestedUnlistedItem()
    {
        return $this->belongsTo(RequestedUnlistedItem::class, 'unlisted_request_id', 'unlisted_request_id');
    }
}
