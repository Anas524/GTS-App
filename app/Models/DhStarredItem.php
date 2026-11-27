<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DhStarredItem extends Model
{
    protected $table = 'dh_starred_items';

    protected $fillable = [
        'user_id',
        'item_type',
        'item_id',
    ];
}
