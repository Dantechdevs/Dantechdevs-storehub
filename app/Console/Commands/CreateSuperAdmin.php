<?php
namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

class CreateSuperAdmin extends Command
{
    protected $signature = 'storehub:super-admin {email}';
    protected $description = 'Create the platform Super Admin account';

    public function handle(): int
    {
        $email = $this->argument('email');
        if (User::where('email', $email)->exists()) {
            $this->error('That email already has an account. Use a separate one.');
            return self::FAILURE;
        }
        $password = (string) $this->secret('Password (at least 12 characters)');
        if (strlen($password) < 12) {
            $this->error('Password too short.');
            return self::FAILURE;
        }
        $user = new User(['name' => 'Super Admin', 'email' => $email, 'password' => $password]);
        $user->forceFill(['is_super_admin' => true])->save();
        $this->info('Super Admin created.');

        return self::SUCCESS;
    }
}
