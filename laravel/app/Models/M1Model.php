<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

abstract class M1Model extends Model
{
    protected $guarded = ['*'];

    protected $keyType = 'string';

    public $incrementing = false;

    public const CREATED_AT = 'createdAt';

    public const UPDATED_AT = 'updatedAt';
}
