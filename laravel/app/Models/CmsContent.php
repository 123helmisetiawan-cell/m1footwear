<?php

namespace App\Models;

class CmsContent extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'cms_content';

    protected $casts = [
        'content' => 'array',
        'publishedAt' => 'datetime',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];
}
