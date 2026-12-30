<?php
// Where the web app lives. Reset and verification emails send people here.
return ['frontend_url' => env('FRONTEND_URL', 'http://localhost:8080'),
    // New sign-ups wait for the Super Admin before their online store is public.
    'require_approval' => (bool) env('REQUIRE_BUSINESS_APPROVAL', true)];
