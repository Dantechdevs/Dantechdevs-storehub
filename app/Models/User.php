<?php
namespace App\Models;

use Illuminate\Auth\MustVerifyEmail as VerifiesEmail;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable implements MustVerifyEmail
{
    use HasApiTokens, HasFactory, Notifiable, VerifiesEmail;

    protected $fillable = ['name', 'email', 'password'];
    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime', 'password' => 'hashed',
            'is_super_admin' => 'boolean', 'must_change_password' => 'boolean',
        ];
    }

    public function businesses()
    {
        return $this->belongsToMany(Business::class, 'business_users')->withPivot('role')->withTimestamps();
    }

    /** The reset link opens the web app, which then calls POST /auth/reset-password. */
    public function sendPasswordResetNotification($token): void
    {
        ResetPassword::createUrlUsing(fn ($user, string $token) => rtrim(config('storehub.frontend_url'), '/')
            .'/reset-password?token='.$token.'&email='.urlencode($user->getEmailForPasswordReset()));

        $this->notify(new ResetPassword($token));
    }
}
