<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SuperAdminController
{
    public function overview()
    {
        return ['data' => [
            'businesses' => Business::count(),
            'active' => Business::where('status', 'active')->count(),
            'suspended' => Business::where('status', 'suspended')->count(),
            'users' => DB::table('users')->count(),
            'orders' => DB::table('orders')->count(),
        ]];
    }

    public function businesses()
    {
        return Business::latest('id')->paginate(20);
    }

    public function updateStatus(Request $request, Business $business)
    {
        $data = $request->validate(['status' => 'required|in:active,suspended']);
        $business->forceFill($data)->save();

        return ['data' => $business];
    }
}
