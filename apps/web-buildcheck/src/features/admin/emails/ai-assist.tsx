'use client';

import type { MailAiMode, MailAiResult } from '@cardai/shared';
import { Sparkles, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import type { MessageDraft } from './message-draft';

const AI_ACTIONS: Array<{ mode: MailAiMode; label: string; needs: 'body' | 'any' }> = [
  { mode: 'rewrite', label: 'Polish', needs: 'body' },
  { mode: 'shorter', label: 'Shorter', needs: 'body' },
  { mode: 'warmer', label: 'Warmer', needs: 'body' },
  { mode: 'urgent', label: 'More urgent', needs: 'body' },
  { mode: 'subjects', label: 'Subject ideas', needs: 'body' },
  { mode: 'translate', label: 'Hindi version', needs: 'body' },
  { mode: 'whatsapp', label: 'WhatsApp version', needs: 'body' },
];

/**
 * Drafts or improves the message with a text model. Results fill the fields (one step of undo);
 * the admin still reviews the preview and sends a test before anything goes out.
 */
export function AiAssist({ value, onChange }: { value: MessageDraft; onChange: (p: Partial<MessageDraft>) => void }) {
  const [open, setOpen] = useState(false);
  const [brief, setBrief] = useState('');
  const [withHindi, setWithHindi] = useState(false);
  const [busy, setBusy] = useState<MailAiMode | null>(null);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [undo, setUndo] = useState<MessageDraft | null>(null);
  const hasBody = value.body.trim().length >= 10;

  const run = async (mode: MailAiMode) => {
    setBusy(mode);
    try {
      const r = await api<MailAiResult>('/admin/emails/ai', {
        method: 'POST',
        json: {
          mode,
          brief,
          type: value.type,
          withHindi: withHindi || mode === 'translate',
          current: {
            subject: value.subject,
            preheader: value.preheader,
            heading: value.heading,
            body: value.body,
            ctaLabel: value.ctaLabel,
            ctaUrl: value.ctaUrl,
            couponCode: value.couponCode,
            whatsappText: value.whatsappText,
          },
        },
      });
      if (mode === 'subjects') {
        setIdeas(r.subjectIdeas ?? []);
        if (!r.subjectIdeas?.length) toast.error('No ideas came back. Try again.');
        return;
      }
      const patch: Partial<MessageDraft> = {};
      for (const k of ['subject', 'preheader', 'heading', 'body', 'ctaLabel', 'ctaUrl', 'whatsappText'] as const) {
        if (r[k] !== undefined) patch[k] = r[k];
      }
      if (r.hi) patch.hi = { ...value.hi, ...Object.fromEntries(Object.entries(r.hi).filter(([, v]) => !!v)) };
      if (!Object.keys(patch).length) {
        toast.error('The AI returned nothing usable. Try again or add more detail.');
        return;
      }
      setUndo(value);
      onChange(patch);
      setIdeas([]);
      toast.success(mode === 'translate' ? 'Hindi version written. Switch to हिंदी to review it.' : 'Done. Review it in the preview before sending.');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'AI is not available right now');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="rounded-[var(--radius-card)] border border-ink/10">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <Sparkles className="size-4 text-ink-soft" aria-hidden />
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="text-[0.875rem] font-medium hover:underline">
          Write with AI
        </button>
        {!open && <span className="text-xs text-ink-soft">Draft from a one-line brief, polish, translate to Hindi or make the WhatsApp version.</span>}
        {undo && (
          <button
            type="button"
            onClick={() => {
              onChange(undo);
              setUndo(null);
            }}
            className="ml-auto inline-flex items-center gap-1 text-xs text-ink-soft hover:text-ink"
          >
            <Undo2 className="size-3.5" aria-hidden /> Undo AI change
          </button>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-3 border-t border-ink/10 px-4 py-3">
          <Textarea
            rows={3}
            value={brief}
            maxLength={2000}
            onChange={(e) => setBrief(e.target.value)}
            aria-label="What is this message about?"
            placeholder="What is it about? e.g. Wedding season sale, 25% off video invitations till 15 Dec with code SHAADI25, for people who made a card but never a video."
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!!busy || brief.trim().length < 8}
              onClick={() => void run('draft')}
              className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] bg-primary px-3 text-[0.8125rem] text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              <Sparkles className="size-3.5" aria-hidden /> {busy === 'draft' ? 'Writing…' : hasBody ? 'Draft again' : 'Draft it'}
            </button>
            <label className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
              <input type="checkbox" checked={withHindi} onChange={(e) => setWithHindi(e.target.checked)} className="size-3.5 accent-[var(--color-primary)]" />
              Also write Hindi
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {AI_ACTIONS.map((a) => (
              <button
                key={a.mode}
                type="button"
                disabled={!!busy || (a.needs === 'body' && !hasBody)}
                onClick={() => void run(a.mode)}
                className="h-7 rounded-[var(--radius-control)] border border-ink/15 px-2.5 text-xs text-ink-soft transition-colors hover:border-ink/40 hover:text-ink disabled:opacity-40"
              >
                {busy === a.mode ? '…' : a.label}
              </button>
            ))}
          </div>
          {!!ideas.length && (
            <div className="flex flex-col gap-1">
              <p className="text-xs text-ink-soft">Pick a subject:</p>
              {ideas.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setUndo(value);
                    onChange({ subject: s });
                    setIdeas([]);
                  }}
                  className="rounded-[var(--radius-control)] border border-ink/10 px-3 py-1.5 text-left text-[0.8125rem] hover:border-ink/40"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <p className="text-[0.6875rem] text-ink-soft">AI can get facts wrong. Check offers, dates and links in the preview, and send yourself a test.</p>
        </div>
      )}
    </section>
  );
}
