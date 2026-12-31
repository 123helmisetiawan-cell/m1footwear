<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
        'from' => env('EMAIL_FROM'),
    ],

    'midtrans' => [
        'server_key' => env('MIDTRANS_SERVER_KEY'),
        'client_key' => env('MIDTRANS_CLIENT_KEY'),
        'is_production' => env('MIDTRANS_IS_PRODUCTION', false),
    ],

    'biteship' => [
        'api_key' => env('BITESHIP_API_KEY'),
        'origin_postal_code' => env('BITESHIP_ORIGIN_POSTAL_CODE'),
    ],

    'm1' => [
        'token_hash_secret' => env('TOKEN_HASH_SECRET'),
        'better_auth_secret' => env('BETTER_AUTH_SECRET'),
        'scrypt_node_binary' => env('BETTER_AUTH_SCRYPT_NODE_BINARY', 'node'),
        'cron_secret' => env('CRON_SECRET'),
        'worker_mode' => env('WORKER_MODE', 'VPS_WORKER'),
        'stock_reservation_ttl_minutes' => env('STOCK_RESERVATION_TTL_MINUTES', 30),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
