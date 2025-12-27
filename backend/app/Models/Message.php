<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Message extends Model
{
    use HasFactory;
    protected $primaryKey = 'message_id';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'sender_id',
        'receiver_id',
        'content',
        'sent_at',
        'is_read',
    ];

    protected $casts = [
        'sent_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function sender()
    {
        return $this->belongsTo(Borrower::class, 'sender_id', 'borrower_id');
    }

    public function receiver()
    {
        return $this->belongsTo(Borrower::class, 'receiver_id', 'borrower_id');
    }
}
