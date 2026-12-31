<?php

namespace Tests\Unit;

use App\Exceptions\IntegrationException;
use App\Services\MidtransService;
use App\Services\ShippingService;
use App\Services\TransactionalEmailService;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class IntegrationServicesTest extends TestCase
{
    public function test_midtrans_signature_mapping_and_snap_request_match_existing_contract(): void
    {
        config([
            'services.midtrans.server_key' => 'SB-Mid-server-TESTKEY123',
            'services.midtrans.client_key' => 'SB-Mid-client-TESTKEY123',
            'services.midtrans.is_production' => false,
        ]);

        $payload = [
            'order_id' => 'M1-20261227-ABC123',
            'status_code' => '200',
            'gross_amount' => '371000.00',
        ];
        $signature = MidtransService::computeSignature([
            'orderId' => $payload['order_id'],
            'statusCode' => $payload['status_code'],
            'grossAmount' => $payload['gross_amount'],
            'serverKey' => 'SB-Mid-server-TESTKEY123',
        ]);

        self::assertTrue(MidtransService::verifySignature(
            [...$payload, 'signature_key' => $signature],
            'SB-Mid-server-TESTKEY123'
        ));
        self::assertFalse(MidtransService::verifySignature(
            [...$payload, 'gross_amount' => '1000.00', 'signature_key' => $signature],
            'SB-Mid-server-TESTKEY123'
        ));
        self::assertSame(
            'midtrans:M1-20261227-ABC123:tx-1:settlement:200',
            MidtransService::idempotencyKey([
                'order_id' => 'M1-20261227-ABC123',
                'transaction_id' => 'tx-1',
                'transaction_status' => 'settlement',
                'status_code' => '200',
            ])
        );
        self::assertSame('PENDING', MidtransService::mapStatus('capture', 'challenge'));
        self::assertTrue(MidtransService::isPaidStatus(MidtransService::mapStatus('settlement')));

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token',
                'redirect_url' => 'https://snap.example/checkout',
            ], 201),
        ]);

        $result = (new MidtransService)->createSnapTransaction(
            'M1-20261227-ABC123',
            371000,
            'Pembeli M1',
            'buyer@example.test',
            '081234567890',
            30
        );

        self::assertSame([
            'token' => 'snap-token',
            'redirectUrl' => 'https://snap.example/checkout',
        ], $result);
        Http::assertSent(static fn (Request $request): bool => $request->url() === 'https://app.sandbox.midtrans.com/snap/v1/transactions'
            && $request['transaction_details']['gross_amount'] === 371000
            && $request['expiry']['duration'] === 30
        );
    }

    public function test_biteship_rate_mapping_and_sorting_preserve_provider_data(): void
    {
        config([
            'services.biteship.api_key' => 'test-key',
            'services.biteship.origin_postal_code' => '12345',
        ]);
        Http::fake([
            'https://api.biteship.com/v1/rates/couriers' => Http::response([
                'pricing' => [
                    [
                        'courier_code' => 'jne',
                        'courier_name' => 'JNE',
                        'courier_service_code' => 'REG',
                        'courier_service_name' => 'Reguler',
                        'duration' => '2 - 3 days',
                        'price' => 22000,
                    ],
                    [
                        'courier_code' => 'jnt',
                        'courier_name' => 'J&T',
                        'courier_service_code' => 'EZ',
                        'courier_service_name' => 'EZ',
                        'duration' => '1 day',
                        'price' => 18000,
                    ],
                ],
            ]),
        ]);

        $quotes = (new ShippingService)->fetchRates('54321', 920, 350000, 'jne,jnt');

        self::assertSame(['jnt', 'jne'], array_column($quotes, 'courierCode'));
        self::assertSame(2, $quotes[1]['minDays']);
        self::assertSame(3, $quotes[1]['maxDays']);
        Http::assertSent(static fn (Request $request): bool => $request['destination_postal_code'] === 54321
            && $request['items'][0]['weight'] === 920
        );
    }

    public function test_integration_failures_are_explicit_and_email_content_is_escaped(): void
    {
        config([
            'services.biteship.api_key' => null,
            'services.biteship.origin_postal_code' => null,
            'services.resend.key' => null,
        ]);

        try {
            (new ShippingService)->fetchRates('54321', 900);
            self::fail('Missing Biteship credentials should be reported.');
        } catch (IntegrationException $exception) {
            self::assertSame('BITESHIP_NOT_CONFIGURED', $exception->errorCode);
            self::assertSame(503, $exception->statusCode);
        }

        $email = (new TransactionalEmailService)->buildGuestTrackingEmail(
            'M1-<ORDER>',
            'https://example.test/track?x=1&y=2',
            '<Pembeli>'
        );
        self::assertStringContainsString('&lt;Pembeli&gt;', $email['html']);
        self::assertStringContainsString('&amp;y=2', $email['html']);
        self::assertStringContainsString('RESEND_API_KEY', (
            new TransactionalEmailService
        )->send('buyer@example.test', $email['subject'], $email['html'], $email['text'])['reason']);
    }

    public function test_resend_email_is_skipped_when_sender_address_is_missing(): void
    {
        config([
            'services.resend.key' => 'resend-test-key',
            'services.resend.from' => null,
        ]);

        $result = (new TransactionalEmailService)->send(
            'buyer@example.test',
            'Test email',
            '<p>Test</p>',
            'Test'
        );

        self::assertFalse($result['sent']);
        self::assertTrue($result['skipped']);
        self::assertStringContainsString('EMAIL_FROM', $result['reason']);
    }
}
