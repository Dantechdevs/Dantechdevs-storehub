<?php
namespace App\Http\Controllers\Api;

use App\Support\Audit;
use App\Support\Permissions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SuperAdminHelpController
{
    public function modules()
    {
        $off = DB::table('disabled_modules')->pluck('key')->all();

        return ['data' => collect(Permissions::MODULES)->map(fn ($label, $key) =>
            ['key' => $key, 'label' => $label, 'enabled' => ! in_array($key, $off)])->values()];
    }

    public function setModule(Request $request, string $key)
    {
        abort_unless(isset(Permissions::MODULES[$key]), 404);
        $on = $request->validate(['enabled' => 'required|boolean'])['enabled'];
        DB::table('disabled_modules')->where('key', $key)->delete();
        if (! $on) {
            DB::table('disabled_modules')->insert(['key' => $key]);
        }
        \App\Support\Permissions::flush();
        Audit::log('module.switch', 'module', null, ['module' => $key, 'enabled' => (bool) $on]);

        return $this->modules();
    }

    public function announcements()
    {
        return ['data' => DB::table('announcements')->orderByDesc('id')->limit(50)->get()];
    }

    public function publish(Request $request)
    {
        $data = $request->validate(['title' => 'required|string|max:120', 'body' => 'required|string|max:2000', 'audience' => 'sometimes|in:all,active,pending']);
        $id = DB::table('announcements')->insertGetId($data + ['created_at' => now(), 'updated_at' => now()]);
        Audit::log('announcement.publish', 'announcement', $id, []);

        return response()->json(['data' => ['id' => $id]], 201);
    }

    public function remove(int $id)
    {
        DB::table('announcements')->where('id', $id)->delete();
        Audit::log('announcement.remove', 'announcement', $id, []);

        return response()->noContent();
    }

    public function tickets()
    {
        return ['data' => DB::table('support_tickets')->join('businesses', 'businesses.id', '=', 'support_tickets.business_id')
            ->select('support_tickets.*', 'businesses.name as business')
            ->orderByRaw("support_tickets.status = 'open' desc")->orderByDesc('support_tickets.id')->limit(100)->get()];
    }

    public function reply(Request $request, int $id)
    {
        $data = $request->validate(['reply' => 'required|string|max:3000']);
        abort_unless(DB::table('support_tickets')->where('id', $id)
            ->update($data + ['status' => 'answered', 'updated_at' => now()]), 404);
        Audit::log('support.reply', 'ticket', $id, []);

        return ['data' => true];
    }
}
