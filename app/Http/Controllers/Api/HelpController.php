<?php
namespace App\Http\Controllers\Api;

use App\Support\Permissions;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** A business's side of announcements and support. Every ticket query is limited to the current business. */
class HelpController
{
    public function announcements()
    {
        return ['data' => DB::table('announcements')->orderByDesc('id')->limit(3)->get()];
    }

    public function tickets(Request $request)
    {
        // Owners and managers see the business's tickets; other staff see their own.
        return ['data' => DB::table('support_tickets')->where('business_id', Tenant::id())
            ->when(! Permissions::allows($request, 'team.manage'), fn ($q) => $q->where('user_id', $request->user()->id))
            ->orderByDesc('id')->limit(50)->get()];
    }

    public function open(Request $request)
    {
        $data = $request->validate(['subject' => 'required|string|max:120', 'message' => 'required|string|max:3000']);
        DB::table('support_tickets')->insert($data + ['business_id' => Tenant::id(), 'user_id' => $request->user()->id,
            'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['data' => true], 201);
    }
}
