<?php
namespace App\Http\Controllers\Api;

use App\Models\Business;
use App\Models\User;
use App\Support\Audit;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class TeamController
{
    /** "owner" can never be assigned through the API. */
    private const ROLES = ['manager', 'store_manager', 'cashier', 'sales_attendant', 'inventory_officer', 'accountant'];

    public function index()
    {
        $members = $this->business()->users()->orderBy('name')->get();

        return ['data' => $members->map(fn ($u) => $this->row($u))->values()];
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'email' => 'required|email|max:255',
            'role' => ['required', Rule::in(self::ROLES)],
            'password' => ['required', Password::min(8)],
        ]);
        $this->guard($request, $data['role']);

        $business = $this->business();
        $user = DB::transaction(function () use ($data, $business) {
            // An existing account is attached as-is; its name and password are never overwritten.
            $user = User::where('email', $data['email'])->first();
            if (! $user) {
                $user = User::create(['name' => $data['name'], 'email' => $data['email'], 'password' => $data['password']]);
                // The owner chose this password, so the new person must replace it at first sign-in.
                $user->forceFill(['must_change_password' => true])->save();
            }

            if ($business->users()->whereKey($user->id)->exists()) {
                throw ValidationException::withMessages(['email' => 'This person is already on your team.']);
            }
            $business->users()->attach($user->id, ['role' => $data['role']]);
            Audit::log('team.add', 'user', $user->id, ['role' => $data['role']]);

            return $business->users()->whereKey($user->id)->first();
        });

        return response()->json(['data' => $this->row($user)], 201);
    }

    public function update(Request $request, $id)
    {
        $data = $request->validate(['role' => ['required', Rule::in(self::ROLES)]]);
        $member = $this->member($id);
        $from = $member->pivot->role;
        $this->guard($request, $from);
        $this->guard($request, $data['role']);

        DB::transaction(function () use ($member, $data, $from) {
            $this->business()->users()->updateExistingPivot($member->id, ['role' => $data['role']]);
            Audit::log('team.role_change', 'user', $member->id, ['from' => $from, 'to' => $data['role']]);
        });

        return ['data' => $this->row($this->member($id))];
    }

    public function destroy(Request $request, $id)
    {
        $member = $this->member($id);
        abort_if($member->id === $request->user()->id, 422, 'You cannot remove yourself.');
        $this->guard($request, $member->pivot->role);

        // Detach only: the person's account and the business's data are kept.
        DB::transaction(function () use ($member) {
            $this->business()->users()->detach($member->id);
            Audit::log('team.remove', 'user', $member->id, ['role' => $member->pivot->role]);
        });

        return response()->noContent();
    }

    private function guard(Request $request, string $targetRole): void
    {
        abort_if($targetRole === 'owner', 403, 'The owner cannot be changed.');
        abort_if(
            $targetRole === 'manager' && $request->attributes->get('role') !== 'owner',
            403,
            'Only the owner can manage managers.'
        );
    }

    private function business(): Business
    {
        return Business::findOrFail(Tenant::id());
    }

    private function member($id): User
    {
        return $this->business()->users()->whereKey($id)->firstOrFail();
    }

    private function row(User $u): array
    {
        return [
            'id' => $u->id, 'name' => $u->name, 'email' => $u->email,
            'role' => $u->pivot->role, 'joined_at' => $u->pivot->created_at,
        ];
    }
}
