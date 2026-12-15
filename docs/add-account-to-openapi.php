<?php
// Run once from the backend folder:  php docs/add-account-to-openapi.php
$file = __DIR__.'/openapi.json';
$spec = json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
$paths = $spec['paths'] ?? [];

$prefix = '';
foreach (array_keys($paths) as $p) {
    if (str_starts_with($p, '/api/v1/')) { $prefix = '/api/v1'; break; }
}
$security = null;
foreach ($paths as $ops) {
    foreach ($ops as $op) {
        if (is_array($op) && isset($op['security'])) { $security = $op['security']; break 2; }
    }
}
$ok = fn ($d) => ['description' => $d];
$op = function (string $summary, array $responses, array $extra = [], bool $auth = false) use ($security) {
    $o = ['tags' => ['Account'], 'summary' => $summary, 'responses' => $responses] + $extra;
    if ($auth && $security) { $o['security'] = $security; }
    return $o;
};
$body = fn ($props, $required = []) => ['requestBody' => ['required' => true, 'content' => ['application/json' => [
    'schema' => ['type' => 'object', 'required' => $required, 'properties' => $props]]]]];
$str = ['type' => 'string'];

$new = [
    '/auth/forgot-password' => ['post' => $op('Email a password reset link (same answer for unknown emails)',
        ['200' => $ok('Always the same message'), '429' => $ok('Too many requests')], $body(['email' => $str], ['email']))],
    '/auth/reset-password' => ['post' => $op('Set a new password using the emailed token',
        ['200' => $ok('Password updated; all sessions ended'), '422' => $ok('Invalid or expired link, or weak password')],
        $body(['token' => $str, 'email' => $str, 'password' => $str, 'password_confirmation' => $str], ['token', 'email', 'password', 'password_confirmation']))],
    '/auth/change-password' => ['post' => $op('Change your own password; ends your other sessions',
        ['200' => $ok('Changed'), '422' => $ok('Wrong current password or weak new one')],
        $body(['current_password' => $str, 'password' => $str, 'password_confirmation' => $str], ['current_password', 'password', 'password_confirmation']), true)],
    '/auth/resend-verification' => ['post' => $op('Send the email verification link again', ['200' => $ok('Sent if not yet verified')], [], true)],
    '/auth/verify-email/{id}/{hash}' => ['get' => $op('Signed link from the verification email; redirects to the web app',
        ['302' => $ok('Verified; redirect to /email-verified'), '403' => $ok('Invalid or unsigned link')],
        ['parameters' => [
            ['name' => 'id', 'in' => 'path', 'required' => true, 'schema' => ['type' => 'integer']],
            ['name' => 'hash', 'in' => 'path', 'required' => true, 'schema' => $str]]])],
];
foreach ($new as $path => $ops) { $paths[$prefix.$path] = $ops; }
$spec['paths'] = $paths;
file_put_contents($file, json_encode($spec, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
echo "Added ".count($new)." account paths (prefix '".$prefix."').\n";
