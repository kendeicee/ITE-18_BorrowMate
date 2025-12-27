<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Item extends Model
{
    use HasFactory;
    protected $primaryKey = 'item_id';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'owner_id',
        'category_id',
        'item_name',
        'description',
        'image_url',
        'status',
        'rental_fee',
        'deposit_fee',
        'min_bid_price',
        'bid_start_date',
        'bid_end_date',
        'bid_increment',
        'duration_days',
        'date_posted',
    ];

    protected $casts = [
        'bid_start_date' => 'datetime',
        'bid_end_date' => 'datetime',
        'date_posted' => 'datetime',
    ];

    public function owner()
    {
        return $this->belongsTo(Owner::class, 'owner_id', 'owner_id');
    }

    public function category()
    {
        return $this->belongsTo(Category::class, 'category_id', 'category_id');
    }

    public function requestItems()
    {
        return $this->hasMany(RequestItem::class, 'item_id', 'item_id');
    }

    public function biddings()
    {
        return $this->hasMany(Bidding::class, 'item_id', 'item_id');
    }
}
