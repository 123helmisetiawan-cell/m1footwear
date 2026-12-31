<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;

abstract class M1Authenticatable extends Authenticatable
{
    protected $guarded = ['*'];

    protected $keyType = 'string';

    public $incrementing = false;

    public const CREATED_AT = 'createdAt';

    public const UPDATED_AT = 'updatedAt';
}
