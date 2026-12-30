<?php
namespace App\Mail;

use App\Models\Business;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class BusinessApproved extends Mailable
{
    public function __construct(public Business $business) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "{$this->business->name} is approved on StoreHub");
    }

    public function content(): Content
    {
        $site = rtrim((string) config('storehub.frontend_url'), '/');

        return new Content(view: 'emails.business-approved', with: [
            'name' => $this->business->name,
            'trialDays' => (int) config('billing.trial_days'),
            'trialEnds' => $this->business->trial_ends_at?->format('j F Y'),
            'storeUrl' => $site.'/store/'.$this->business->slug,
            'loginUrl' => $site.'/login',
        ]);
    }
}
