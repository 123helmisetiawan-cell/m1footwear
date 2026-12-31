<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

trait HasLegacyCuid
{
    protected static function bootHasLegacyCuid(): void
    {
        static::creating(static function (Model $model): void {
            if (! $model->getKey()) {
                $model->setAttribute($model->getKeyName(), 'c'.Str::lower(Str::random(24)));
            }
        });
    }
}
