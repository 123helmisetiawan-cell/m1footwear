<?php

namespace App\Models;

class PaymentWebhookEvent extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'payment_webhook_event';

    public $timestamps = false;

    protected $casts = [
        'signatureVerified' => 'boolean',
        'payload' => 'array',
        'receivedAt' => 'datetime',
        'processedAt' => 'datetime',
    ];
}
