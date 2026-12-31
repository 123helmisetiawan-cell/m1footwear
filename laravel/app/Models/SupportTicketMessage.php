<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SupportTicketMessage extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'support_ticket_message';

    public const UPDATED_AT = null;

    protected $casts = [
        'isStaff' => 'boolean',
        'createdAt' => 'datetime',
    ];

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(SupportTicket::class, 'ticketId', 'id');
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'senderId', 'id');
    }
}
