<?php
// Run once from the backend folder:  php docs/add-storefront-checkout-to-openapi.php
$file = __DIR__.'/openapi.json';
$spec = json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
$paths = $spec['paths'] ?? [];

$prefix = '';
foreach (array_keys($paths) as $p) {
    if (str_starts_with($p, '/api/v1/')) { $prefix = '/api/v1'; break; }
}

$ok = fn ($d) => ['description' => $d];
$path = fn ($name) => ['name' => $name, 'in' => 'path', 'required' => true, 'schema' => ['type' => 'string']];
$token = ['name' => 'X-Cart-Token', 'in' => 'header', 'required' => true, 'schema' => ['type' => 'string'],
    'description' => 'Secret returned once when the cart was created'];
$body = fn (array $required, array $props) => ['type' => 'object', 'required' => $required, 'properties' => $props];
$op = function (string $summary, array $responses, array $parameters, ?array $schema = null) {
    $o = ['tags' => ['Storefront checkout'], 'summary' => $summary, 'parameters' => $parameters, 'responses' => $responses];
    if ($schema) {
        $o['requestBody'] = ['required' => true, 'content' => ['application/json' => ['schema' => $schema]]];
    }

    return $o;
};
$str = ['type' => 'string'];
$slug = $path('slug');
$number = $path('orderNumber');
$phone = $body(['phone'], ['phone' => $str]);

$new = [
    '/stores/{slug}/cart' => [
        'post' => $op('Start a cart. The token in the answer is shown once; send it as X-Cart-Token afterwards.',
            ['201' => $ok('Cart token and expiry'), '404' => $ok('Store not found or not open'), '429' => $ok('Too many requests')], [$slug]),
        'get' => $op('Show the cart with live prices and stock',
            ['200' => $ok('Cart lines and subtotal'), '404' => $ok('Unknown or expired cart')], [$slug, $token]),
    ],
    '/stores/{slug}/cart/items' => [
        'post' => $op('Set the quantity of one product in the cart',
            ['200' => $ok('Updated cart'), '404' => $ok('Unknown cart or product'), '409' => $ok('Cart already checked out'), '422' => $ok('Invalid quantity or cart full')],
            [$slug, $token], $body(['product_id', 'quantity'], ['product_id' => ['type' => 'integer'], 'quantity' => ['type' => 'integer', 'minimum' => 1, 'maximum' => 100]])),
    ],
    '/stores/{slug}/cart/items/{productId}' => [
        'delete' => $op('Remove one product from the cart',
            ['200' => $ok('Updated cart'), '404' => $ok('Unknown cart'), '409' => $ok('Cart already checked out')], [$slug, $path('productId'), $token]),
    ],
    '/stores/{slug}/checkout' => [
        'post' => $op('Place the order as a guest and send an M-Pesa prompt. Repeating it returns the same order.',
            ['201' => $ok('Order placed; payment pending (payment_error is set if the prompt could not start)'),
                '200' => $ok('Order was already placed'), '403' => $ok('Store not taking orders'),
                '404' => $ok('Unknown cart'), '422' => $ok('Empty cart, not enough stock, bad coupon or bad details')],
            [$slug, $token],
            $body(['name', 'phone', 'address_line'], ['name' => $str, 'phone' => $str, 'email' => $str, 'address_line' => $str,
                'town' => $str, 'county' => $str, 'notes' => $str, 'coupon_code' => $str])),
    ],
    '/stores/{slug}/orders/{orderNumber}' => [
        'get' => $op('Order status for the shopper who placed it',
            ['200' => $ok('Order, items and latest payment'), '404' => $ok('Wrong order number or cart token')], [$slug, $number, $token]),
    ],
    '/stores/{slug}/orders/{orderNumber}/pay' => [
        'post' => $op('Send a new M-Pesa prompt for an unpaid order',
            ['202' => $ok('Prompt sent'), '404' => $ok('Wrong order number or cart token'), '422' => $ok('Already paid, cancelled or a payment is pending')],
            [$slug, $number, $token], $phone),
    ],
    '/stores/{slug}/orders/{orderNumber}/verify' => [
        'post' => $op('Ask M-Pesa for the final result of the pending payment',
            ['200' => $ok('Order with its current payment status'), '404' => $ok('Wrong order number or cart token')], [$slug, $number, $token]),
    ],
];

foreach ($new as $p => $ops) {
    $paths[$prefix.$p] = array_merge($paths[$prefix.$p] ?? [], $ops);
}
$spec['paths'] = $paths;
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
echo 'Added '.count($new)." paths (prefix '".$prefix."').\n";
