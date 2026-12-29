<?php
// Required from inside the SetTenant group in routes/api.php, so every route here is tenant-scoped.
use App\Http\Controllers\Api\AuditLogController;
use App\Http\Middleware\EnsurePermission;
use Illuminate\Support\Facades\Route;

Route::get('audit-log', [AuditLogController::class, 'index'])->middleware(EnsurePermission::class.':audit.view');
