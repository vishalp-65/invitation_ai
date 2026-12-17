'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';

/** Name, email language and offer emails. Email address and sign-in methods stay with the person. */
export function ProfileDialog({ id, initial, onClose, onSaved }: { id: string; initial: { name: string | null; locale: 'en' | 'hi'; marketingEmails: boolean; productEmails: boolean; whatsappOffers: boolean; whatsappUpdates: boolean; phone: string | null }; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(initial.name ?? '');
  const [locale, setLocale] = useState<'en' | 'hi'>(initial.locale);
  const [marketing, setMarketing] = useState(initial.marketingEmails);
  const [updates, setUpdates] = useState(initial.productEmails);
  const [waOffers, setWaOffers] = useState(initial.whatsappOffers);
  const [waUpdates, setWaUpdates] = useState(initial.whatsappUpdates);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/admin/users/${id}/profile`, { method: 'PATCH', json: { name: name.trim() || null, locale, marketingEmails: marketing, productEmails: updates, whatsappOffers: waOffers, whatsappUpdates: waUpdates } });
      toast.success('Profile saved');
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onClose={onClose} title="Edit profile">
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <Field label="Name">{(fid) => <Input id={fid} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />}</Field>
        <Field label="Email language">
          {(fid) => (
            <Select id={fid} value={locale} onChange={(e) => setLocale(e.target.value as 'en' | 'hi')}>
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </Select>
          )}
        </Field>
        <label className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-ink/10 p-3 text-sm">
          <span>
            Offer emails
            <span className="block text-xs text-ink-soft">Only turn on if the person asked for it (consent)</span>
          </span>
          <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-ink/10 p-3 text-sm">
          <span>
            Update and report emails
            <span className="block text-xs text-ink-soft">Product news and invitation analytics. On by default.</span>
          </span>
          <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={updates} onChange={(e) => setUpdates(e.target.checked)} />
        </label>
        {initial.phone && (
          <>
            <label className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-ink/10 p-3 text-sm">
              <span>
                WhatsApp offers
                <span className="block text-xs text-ink-soft">Only turn on if the person asked for it (consent)</span>
              </span>
              <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={waOffers} onChange={(e) => setWaOffers(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-ink/10 p-3 text-sm">
              <span>
                WhatsApp updates and reports
                <span className="block text-xs text-ink-soft">Off after they reply STOP. Includes service notices.</span>
              </span>
              <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={waUpdates} onChange={(e) => setWaUpdates(e.target.checked)} />
            </label>
          </>
        )}
        <p className="text-xs text-ink-soft">The email address and Google sign-in can only be changed by the person, so nobody can take over an account from here.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="line" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" size="sm" loading={busy}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
