<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Order extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'order';

    protected $casts = [
        'guestAccessTokenExpiresAt' => 'datetime',
        'subtotalIdr' => 'integer',
        'discountIdr' => 'integer',
        'voucherDiscountIdr' => 'integer',
        'shippingCostIdr' => 'integer',
        'taxIdr' => 'integer',
        'totalIdr' => 'integer',
        'shippingAddressSnapshot' => 'array',
        'paymentExpiresAt' => 'datetime',
        'paidAt' => 'datetime',
        'cancelledAt' => 'datetime',
        'completedAt' => 'datetime',
        'createdAt' => 'datetime',
        'updatedAt' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'userId', 'id');
    }

    public function voucher(): BelongsTo
    {
        return $this->belongsTo(Voucher::class, 'voucherId', 'id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class, 'orderId', 'id');
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class, 'orderId', 'id');
    }

    public function reservations(): HasMany
    {
        return $this->hasMany(StockReservation::class, 'orderId', 'id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class, 'orderId', 'id');
    }

    public function shipment(): HasOne
    {
        return $this->hasOne(Shipment::class, 'orderId', 'id');
    }

    public function voucherRedemption(): HasOne
    {
        return $this->hasOne(VoucherRedemption::class, 'orderId', 'id');
    }

    public function returnRequests(): HasMany
    {
        return $this->hasMany(ReturnRequest::class, 'orderId', 'id');
    }
}
