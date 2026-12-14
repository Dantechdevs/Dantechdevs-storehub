import { createFileRoute } from "@tanstack/react-router";
import { Mail, MapPin, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";

import { FormNotice } from "@/components/site/FormNotice";
import { PageHero, Section } from "@/components/site/Section";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { contactDetails } from "@/data/marketing";
import { useApiSubmit } from "@/hooks/use-api-submit";
import { contactService } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: pageMeta("Contact", "Talk to the Dantechdevs StoreHub team by phone, email or message."),
  }),
  component: ContactPage,
});

function ContactPage() {
  const { state, submit, isSubmitting } = useApiSubmit();
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const sent = await submit(
      () => contactService.send(form),
      "Thank you. Your message has been sent and we will reply soon.",
    );
    if (sent) setForm({ name: "", email: "", subject: "", message: "" });
  }

  return (
    <SiteLayout>
      <PageHero
        eyebrow="Contact"
        title="Talk to us"
        description="Questions about StoreHub, pricing or getting your business online? We are happy to help."
      />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <ul className="space-y-4">
            <li className="flex gap-4 rounded-2xl border bg-card p-5 shadow-card">
              <Phone className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <h2 className="font-bold text-navy">Call us</h2>
                {contactDetails.phones.map((phone) => (
                  <a key={phone} href={`tel:${phone}`} className="block text-sm text-muted-foreground hover:text-primary">
                    {phone}
                  </a>
                ))}
              </div>
            </li>
            <li className="flex gap-4 rounded-2xl border bg-card p-5 shadow-card">
              <Mail className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="font-bold text-navy">Email</h2>
                <a href={`mailto:${contactDetails.email}`} className="text-sm break-all text-muted-foreground hover:text-primary">
                  {contactDetails.email}
                </a>
              </div>
            </li>
            <li className="flex gap-4 rounded-2xl border bg-card p-5 shadow-card">
              <MapPin className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <h2 className="font-bold text-navy">Location</h2>
                <p className="text-sm text-muted-foreground">{contactDetails.location}</p>
              </div>
            </li>
          </ul>

          <form onSubmit={onSubmit} className="space-y-5 rounded-2xl border bg-card p-6 shadow-card sm:p-8">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Your name</Label>
                <Input id="name" required maxLength={100} value={form.name} onChange={(e) => set("name")(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" required maxLength={255} value={form.email} onChange={(e) => set("email")(e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Input id="subject" required maxLength={150} value={form.subject} onChange={(e) => set("subject")(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="message">Message</Label>
              <Textarea id="message" required rows={6} maxLength={2000} value={form.message} onChange={(e) => set("message")(e.target.value)} />
            </div>
            <FormNotice state={state} />
            <Button type="submit" variant="gradient" size="xl" disabled={isSubmitting}>
              {isSubmitting ? "Sending…" : "Send message"}
            </Button>
          </form>
        </div>
      </Section>
    </SiteLayout>
  );
}
