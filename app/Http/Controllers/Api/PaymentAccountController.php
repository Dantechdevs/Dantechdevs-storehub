<?php
namespace App\Http\Controllers\Api;

use App\Models\PaymentAccount;
use App\Services\DarajaClient;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

/** The shop's own paybill or till. Secrets go in and never come back out. */
class PaymentAccountController
{
    public function show()
    {
        return $this->present();
    }

    public function save(Request $request)
    {
        $data = $request->validate([
            'account_type' => 'required|in:paybill,till',
            'shortcode' => 'required|digits_between:5,7',
            'till_number' => 'required_if:account_type,till|nullable|digits_between:5,7',
            'consumer_key' => 'required|string|max:200',
            'consumer_secret' => 'required|string|max:200',
            'passkey' => 'required|string|max:200',
            'environment' => 'required|in:sandbox,production',
        ]);
        if ($data['account_type'] === 'paybill') {
            $data['till_number'] = null;
        }

        // The verified account, if there is one, keeps taking payments until this one passes its test.
        $account = DB::transaction(function () use ($data) {
            PaymentAccount::where('status', 'pending')->update(['status' => 'disabled']);

            return PaymentAccount::create($data + ['status' => 'pending']);
        });
        Audit::log('payments.account_saved', 'payment_account', $account->id,
            ['type' => $account->account_type, 'shortcode' => $account->shortcode, 'environment' => $account->environment]);

        return $this->present();
    }

    /** Sends a KES 1 prompt. Paying it proves the details work. */
    public function test(Request $request, DarajaClient $daraja)
    {
        $phone = $request->validate(['phone' => ['required', 'regex:/^(\+?254|0)[17][0-9]{8}$/']])['phone'];
        $account = $this->pending();

        try {
            $id = $daraja->push('254'.substr(preg_replace('/\D/', '', $phone), -9), 1, 'TEST', 'Test', account: $account);
        } catch (Throwable $e) {
            report($e);
            $this->refuse('M-Pesa did not accept these details. Check them and try again.');
        }
        $account->update(['test_checkout_request_id' => $id]);

        return response()->json(['message' => 'Check your phone and enter your M-Pesa PIN.'], 202);
    }

    public function verify(DarajaClient $daraja)
    {
        $account = $this->pending();
        if (! $account->test_checkout_request_id) {
            $this->refuse('Send a test payment first.');
        }

        try {
            $answer = $daraja->query($account->test_checkout_request_id, $account);
        } catch (Throwable $e) {
            report($e);
            $answer = null;
        }
        if (! $answer) {
            $this->refuse('M-Pesa has no answer yet. Try again in a moment.');
        }
        if (! $answer['ok']) {
            $this->refuse('The test payment did not go through: '.$answer['text']);
        }

        DB::transaction(function () use ($account) {
            PaymentAccount::where('status', 'verified')->update(['status' => 'disabled']);
            $account->update(['status' => 'verified', 'verified_at' => now()]);
        });
        Audit::log('payments.account_verified', 'payment_account', $account->id);

        return $this->present();
    }

    /** Stops M-Pesa for this shop. Rows are kept so pending payments can still be checked. */
    public function disable()
    {
        PaymentAccount::where('status', '!=', 'disabled')->update(['status' => 'disabled']);
        Audit::log('payments.account_disabled');

        return $this->present();
    }

    private function pending(): PaymentAccount
    {
        return PaymentAccount::where('status', 'pending')->latest('id')->first()
            ?? $this->refuse('Save your M-Pesa details first.');
    }

    private function present(): array
    {
        $view = fn (?PaymentAccount $a) => $a?->only(['account_type', 'shortcode', 'till_number', 'environment', 'status', 'verified_at']);

        return ['data' => [
            'active' => $view(PaymentAccount::active()),
            'pending' => $view(PaymentAccount::where('status', 'pending')->latest('id')->first()),
        ]];
    }

    private function refuse(string $message): never
    {
        throw ValidationException::withMessages(['payment' => $message]);
    }
}
