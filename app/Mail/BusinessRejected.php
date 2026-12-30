<?php
namespace App\Mail;

use App\Models\Business;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class BusinessRejected extends Mailable
{
    public function __construct(public Business $business, public string $reason) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Your StoreHub application for {$this->business->name}");
    }

    public function content(): Content
    {
        return new Content(view: 'emails.business-rejected', with: [
            'name' => $this->business->name, 'reason' => $this->reason,
        ]);
    }
}
