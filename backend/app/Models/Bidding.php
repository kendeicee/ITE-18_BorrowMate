<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Bidding extends Model
{
    use HasFactory;
    protected $primaryKey = 'bid_id';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'item_id',
        'bidder_id',
        'bid_amount',
        'bid_date',
    ];

    public function item()
    {
        return $this->belongsTo(Item::class, 'item_id', 'item_id');
    }

    public function bidder()
    {
        return $this->belongsTo(Borrower::class, 'bidder_id', 'borrower_id');
    }
}
