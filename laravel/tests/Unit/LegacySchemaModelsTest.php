<?php

namespace Tests\Unit;

use App\Models\Account;
use App\Models\Address;
use App\Models\AdminActivityLog;
use App\Models\AdminProfile;
use App\Models\AnalyticsEvent;
use App\Models\AuditLog;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Category;
use App\Models\CmsContent;
use App\Models\Color;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\JobExecutionLog;
use App\Models\NewsletterSubscriber;
use App\Models\Notification;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Payment;
use App\Models\PaymentWebhookEvent;
use App\Models\Permission;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductModel3D;
use App\Models\ProductReview;
use App\Models\ProductVariant;
use App\Models\RestockNotification;
use App\Models\ReturnRequest;
use App\Models\Role;
use App\Models\RolePermission;
use App\Models\Session;
use App\Models\Shipment;
use App\Models\Size;
use App\Models\StockReservation;
use App\Models\StoreSettings;
use App\Models\SupportTicket;
use App\Models\SupportTicketMessage;
use App\Models\User;
use App\Models\Verification;
use App\Models\Voucher;
use App\Models\VoucherRedemption;
use App\Models\Wishlist;
use App\Models\WishlistItem;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Tests\TestCase;

class LegacySchemaModelsTest extends TestCase
{
    public function test_models_map_all_legacy_tables_and_string_keys(): void
    {
        $tables = [
            Role::class => 'role',
            Permission::class => 'permission',
            RolePermission::class => 'role_permission',
            User::class => 'user',
            AdminProfile::class => 'admin_profile',
            AdminActivityLog::class => 'admin_activity_log',
            StoreSettings::class => 'store_settings',
            Session::class => 'session',
            Account::class => 'account',
            Verification::class => 'verification',
            Address::class => 'address',
            Category::class => 'category',
            Color::class => 'color',
            Size::class => 'size',
            Product::class => 'product',
            ProductImage::class => 'product_image',
            ProductModel3D::class => 'product_model_3d',
            ProductVariant::class => 'product_variant',
            Inventory::class => 'inventory',
            InventoryMovement::class => 'inventory_movement',
            StockReservation::class => 'stock_reservation',
            Cart::class => 'cart',
            CartItem::class => 'cart_item',
            Wishlist::class => 'wishlist',
            WishlistItem::class => 'wishlist_item',
            Voucher::class => 'voucher',
            VoucherRedemption::class => 'voucher_redemption',
            Order::class => 'order',
            OrderItem::class => 'order_item',
            OrderStatusHistory::class => 'order_status_history',
            Payment::class => 'payment',
            PaymentWebhookEvent::class => 'payment_webhook_event',
            Shipment::class => 'shipment',
            ProductReview::class => 'product_review',
            ReturnRequest::class => 'return_request',
            CmsContent::class => 'cms_content',
            SupportTicket::class => 'support_ticket',
            SupportTicketMessage::class => 'support_ticket_message',
            RestockNotification::class => 'restock_notification',
            Notification::class => 'notification',
            NewsletterSubscriber::class => 'newsletter_subscriber',
            AnalyticsEvent::class => 'analytics_event',
            AuditLog::class => 'audit_log',
            JobExecutionLog::class => 'job_execution_log',
        ];

        self::assertCount(44, $tables);

        foreach ($tables as $modelClass => $table) {
            $model = new $modelClass;

            self::assertSame($table, $model->getTable(), $modelClass);
            self::assertSame('string', $model->getKeyType(), $modelClass);
            self::assertFalse($model->getIncrementing(), $modelClass);
        }
    }

    public function test_key_business_relationships_use_explicit_legacy_keys(): void
    {
        self::assertInstanceOf(BelongsTo::class, (new Product)->category());
        self::assertInstanceOf(HasMany::class, (new Product)->variants());
        self::assertInstanceOf(HasMany::class, (new User)->supportTickets());
        self::assertInstanceOf(HasMany::class, (new User)->assignedSupportTickets());
        self::assertInstanceOf(HasMany::class, (new Order)->items());
        self::assertInstanceOf(HasOne::class, (new Order)->shipment());
        self::assertInstanceOf(BelongsTo::class, (new ProductReview)->moderatedBy());
    }

    public function test_migration_baseline_has_no_destructive_sql(): void
    {
        $schema = file_get_contents(database_path('schema/legacy-mysql.sql'));

        self::assertNotFalse($schema);
        self::assertSame(44, preg_match_all('/^CREATE TABLE `[^`]+`/m', $schema));
        self::assertSame(102, preg_match_all('/;\s*(?=--|$)/', $schema));
        self::assertSame(0, preg_match('/^\s*DROP\s/m', $schema));
    }
}
