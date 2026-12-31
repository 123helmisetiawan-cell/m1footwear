<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class User extends M1Authenticatable
{
    use HasLegacyCuid;

    protected $table = 'user';

    protected $casts = [
        'emailVerified' => 'boolean',
        'marketingConsent' => 'boolean',
        'analyticsConsent' => 'boolean',
        'banned' => 'boolean',
        'deletedAt' => 'datetime',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    protected $hidden = [
        'password',
    ];

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class, 'roleId', 'id');
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(Session::class, 'userId', 'id');
    }

    public function accounts(): HasMany
    {
        return $this->hasMany(Account::class, 'userId', 'id');
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(Address::class, 'userId', 'id');
    }

    public function cart(): HasOne
    {
        return $this->hasOne(Cart::class, 'userId', 'id');
    }

    public function wishlist(): HasOne
    {
        return $this->hasOne(Wishlist::class, 'userId', 'id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'userId', 'id');
    }

    public function voucherRedemptions(): HasMany
    {
        return $this->hasMany(VoucherRedemption::class, 'userId', 'id');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(ProductReview::class, 'userId', 'id');
    }

    public function moderatedReviews(): HasMany
    {
        return $this->hasMany(ProductReview::class, 'moderatedById', 'id');
    }

    public function returnRequests(): HasMany
    {
        return $this->hasMany(ReturnRequest::class, 'userId', 'id');
    }

    public function resolvedReturns(): HasMany
    {
        return $this->hasMany(ReturnRequest::class, 'resolvedById', 'id');
    }

    public function restockNotifications(): HasMany
    {
        return $this->hasMany(RestockNotification::class, 'userId', 'id');
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class, 'userId', 'id');
    }

    public function inventoryMovements(): HasMany
    {
        return $this->hasMany(InventoryMovement::class, 'actorId', 'id');
    }

    public function statusChanges(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class, 'actorId', 'id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class, 'actorId', 'id');
    }

    public function analyticsEvents(): HasMany
    {
        return $this->hasMany(AnalyticsEvent::class, 'userId', 'id');
    }

    public function adminProfile(): HasOne
    {
        return $this->hasOne(AdminProfile::class, 'userId', 'id');
    }

    public function adminActivityLogs(): HasMany
    {
        return $this->hasMany(AdminActivityLog::class, 'userId', 'id');
    }

    public function supportTickets(): HasMany
    {
        return $this->hasMany(SupportTicket::class, 'userId', 'id');
    }

    public function assignedSupportTickets(): HasMany
    {
        return $this->hasMany(SupportTicket::class, 'assigneeId', 'id');
    }

    public function supportTicketMessages(): HasMany
    {
        return $this->hasMany(SupportTicketMessage::class, 'senderId', 'id');
    }

    public function updatedStoreSettings(): HasMany
    {
        return $this->hasMany(StoreSettings::class, 'updatedById', 'id');
    }
}
