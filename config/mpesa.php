<?php
return [
    'env' => env('MPESA_ENV', 'sandbox'),
    'key' => env('MPESA_CONSUMER_KEY'),
    'secret' => env('MPESA_CONSUMER_SECRET'),
    'shortcode' => env('MPESA_SHORTCODE', '174379'),
    'passkey' => env('MPESA_PASSKEY'),
    'callback_url' => env('MPESA_CALLBACK_URL'),
    'callback_secret' => env('MPESA_CALLBACK_SECRET'),
];
