<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\IntegrationException;
use Illuminate\Support\Facades\Http;

final class ShippingService
{
    /**
     * @return list<array{
     *     provider: string, courierCode: string, courierName: string,
     *     courierService: string, courierServiceName: string, costIdr: int,
     *     estimatedDeliveryText: string, minDays: ?int, maxDays: ?int
     * }>
     */
    public function fetchRates(
        string $destinationPostalCode,
        int $weightGrams,
        ?int $itemValueIdr = null,
        ?string $couriers = null
    ): array {
        $apiKey = config('services.biteship.api_key');
        $originPostalCode = config('services.biteship.origin_postal_code');
        if (! is_string($apiKey) || $apiKey === ''
            || ! is_string($originPostalCode) || $originPostalCode === '') {
            throw new IntegrationException(
                'Layanan ongkir Biteship belum dikonfigurasi. Isi BITESHIP_API_KEY dan BITESHIP_ORIGIN_POSTAL_CODE di server.',
                'BITESHIP_NOT_CONFIGURED'
            );
        }
        if (! ctype_digit($destinationPostalCode) || ! ctype_digit($originPostalCode)) {
            throw new IntegrationException('Kode pos pengiriman tidak valid.', 'BITESHIP_INVALID_POSTAL_CODE', 422);
        }

        $response = Http::withHeaders(['Authorization' => $apiKey])
            ->acceptJson()
            ->timeout(15)
            ->post('https://api.biteship.com/v1/rates/couriers', [
                'origin_postal_code' => (int) $originPostalCode,
                'destination_postal_code' => (int) $destinationPostalCode,
                'couriers' => $couriers ?? 'jne,sicepat,jnt,anteraja',
                'items' => [[
                    'name' => 'M1 Footwear Order',
                    'description' => 'Sepatu M1 Footwear',
                    'value' => $itemValueIdr ?? 350000,
                    'quantity' => 1,
                    'weight' => max(100, (int) round($weightGrams)),
                ]],
            ]);

        if (! $response->successful()) {
            throw new IntegrationException(
                "Biteship mengembalikan status HTTP {$response->status()}.",
                'BITESHIP_HTTP_ERROR',
                502
            );
        }

        $data = $response->json();
        if (! is_array($data) || ! is_array($data['pricing'] ?? [])) {
            throw new IntegrationException(
                'Respons tarif Biteship tidak sesuai skema yang diharapkan.',
                'BITESHIP_INVALID_RESPONSE',
                502
            );
        }

        $quotes = [];
        foreach ($data['pricing'] as $item) {
            if (! is_array($item)
                || ! is_string($item['courier_code'] ?? null)
                || ! is_string($item['courier_name'] ?? null)
                || ! is_string($item['courier_service_code'] ?? null)
                || ! is_string($item['courier_service_name'] ?? null)
                || (! is_int($item['price'] ?? null) && ! is_float($item['price'] ?? null))
                || ! is_finite((float) $item['price'])
                || (array_key_exists('duration', $item) && ! is_string($item['duration']))
                || (array_key_exists('shipment_duration_range', $item)
                    && ! is_string($item['shipment_duration_range']))) {
                throw new IntegrationException(
                    'Respons tarif Biteship tidak sesuai skema yang diharapkan.',
                    'BITESHIP_INVALID_RESPONSE',
                    502
                );
            }

            $duration = $item['duration'] ?? $item['shipment_duration_range'] ?? '';
            [$minDays, $maxDays] = $this->parseDurationRange(is_string($duration) ? $duration : '');
            $quotes[] = [
                'provider' => 'BITESHIP',
                'courierCode' => $item['courier_code'],
                'courierName' => $item['courier_name'],
                'courierService' => $item['courier_service_code'],
                'courierServiceName' => $item['courier_service_name'],
                'costIdr' => max(0, (int) round((float) $item['price'])),
                'estimatedDeliveryText' => $duration !== '' ? $duration : 'Sesuai konfirmasi kurir',
                'minDays' => $minDays,
                'maxDays' => $maxDays,
            ];
        }

        usort($quotes, static fn (array $a, array $b): int => $a['costIdr'] <=> $b['costIdr']);

        return $quotes;
    }

    /**
     * @return array<string, mixed>
     */
    public function fetchTracking(string $waybillNumber, string $courierCode): array
    {
        $apiKey = config('services.biteship.api_key');
        if (! is_string($apiKey) || $apiKey === '') {
            throw new IntegrationException(
                'BITESHIP_API_KEY belum dikonfigurasi.',
                'BITESHIP_NOT_CONFIGURED'
            );
        }

        $url = 'https://api.biteship.com/v1/trackings/'
            .rawurlencode($waybillNumber).'/couriers/'.rawurlencode($courierCode);
        $response = Http::withHeaders(['Authorization' => $apiKey])
            ->acceptJson()
            ->timeout(15)
            ->get($url);

        if (! $response->successful()) {
            throw new IntegrationException(
                "Gagal mengambil pelacakan resi dari Biteship (HTTP {$response->status()}).",
                'BITESHIP_TRACKING_ERROR',
                502
            );
        }

        $data = $response->json();
        if (! is_array($data) || ! is_array($data['history'] ?? [])) {
            throw new IntegrationException(
                'Respons pelacakan Biteship tidak sesuai skema yang diharapkan.',
                'BITESHIP_INVALID_RESPONSE',
                502
            );
        }

        foreach (['waybill_id', 'status'] as $key) {
            if (array_key_exists($key, $data) && ! is_string($data[$key])) {
                throw new IntegrationException(
                    'Respons pelacakan Biteship tidak sesuai skema yang diharapkan.',
                    'BITESHIP_INVALID_RESPONSE',
                    502
                );
            }
        }
        if (isset($data['courier'])
            && (! is_array($data['courier'])
                || (array_key_exists('company', $data['courier'])
                    && ! is_string($data['courier']['company'])))) {
            throw new IntegrationException(
                'Respons pelacakan Biteship tidak sesuai skema yang diharapkan.',
                'BITESHIP_INVALID_RESPONSE',
                502
            );
        }

        $history = [];
        foreach ($data['history'] ?? [] as $event) {
            if (! is_array($event)
                || ! is_string($event['note'] ?? null)
                || ! is_string($event['updated_at'] ?? null)
                || (array_key_exists('status', $event) && ! is_string($event['status']))) {
                throw new IntegrationException(
                    'Respons pelacakan Biteship tidak sesuai skema yang diharapkan.',
                    'BITESHIP_INVALID_RESPONSE',
                    502
                );
            }
            $history[] = array_intersect_key($event, array_flip(['note', 'updated_at', 'status']));
        }

        return array_intersect_key($data, array_flip(['waybill_id', 'status', 'courier']))
            + ['history' => $history];
    }

    /**
     * @return array{0: ?int, 1: ?int}
     */
    private function parseDurationRange(string $durationText): array
    {
        if (! preg_match_all('/\d+/', $durationText, $matches) || $matches[0] === []) {
            return [null, null];
        }

        $minDays = (int) $matches[0][0];
        $maxDays = isset($matches[0][1]) ? (int) $matches[0][1] : $minDays;

        return [$minDays, $maxDays];
    }
}
