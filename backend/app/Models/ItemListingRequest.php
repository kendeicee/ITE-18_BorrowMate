<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ItemListingRequest extends Model
{
    use HasFactory;
    
    protected $primaryKey = 'request_id';
    protected $table = 'item_listing_requests';
    
    protected $fillable = [
        'post_id',
        'borrower_id',
        'owner_id',
    ];

    public function post()
    {
        return $this->belongsTo(RequestedUnlistedItem::class, 'post_id', 'unlisted_request_id');
    }

    public function borrower()
    {
        return $this->belongsTo(Borrower::class, 'borrower_id', 'borrower_id');
    }

    public function owner()
    {
        return $this->belongsTo(Owner::class, 'owner_id', 'owner_id');
    }
}

