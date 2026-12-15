<?php
use Illuminate\Support\Facades\Route;

Route::view('/', 'welcome');

// The API contract for the frontend developer.
Route::get('/openapi.json', fn () => response()->file(base_path('docs/openapi.json'), ['Content-Type' => 'application/json']));
