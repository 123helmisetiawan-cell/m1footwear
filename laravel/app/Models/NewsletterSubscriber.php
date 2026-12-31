<?php

namespace App\Models;

class NewsletterSubscriber extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'newsletter_subscriber';

    public const UPDATED_AT = null;

    protected $casts = [
        'consentedAt' => 'datetime',
        'isActive' => 'boolean',
        'unsubscribedAt' => 'datetime',
        'createdAt' => 'datetime',
    ];
}
