'use client';

import { MEAL_PREFERENCES, type RsvpStatus } from '@cardai/shared';
import { Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSite } from './context';
import { guestError, postJson } from './utils';
import { Select } from '@/components/ui/select';

/**
 * One reply per function, with headcount. Personal links pre-fill the guest's name.
 * Phone-first: name and mobile autofill, the mobile opens the phone pad, and headcount is a −/+
 * stepper (a number box can't be cleared on a phone without snapping back to 1).
 */
export function RsvpForm() {
  const { data: site, guestToken, accessKey, preview, t, fmt } = useSite();
  const LABELS: Record<RsvpStatus, string> = { yes: t('Coming', 'आ रहे हैं'), maybe: t('Maybe', 'शायद'), no: t("Can't come", 'नहीं आ पाएँगे') };
  const MEAL: Record<(typeof MEAL_PREFERENCES)[number], string> = {
    veg: t('Veg', 'शाकाहारी'),
    non_veg: t('Non-veg', 'मांसाहारी'),
    jain: t('Jain', 'जैन'),
    vegan: t('Vegan', 'वीगन'),
  };
  const maxPax = site.guest?.maxPax ?? 10;
  // Opening a personal link again starts from the last answer: a "no" must not turn back into a "yes".
  const reply = site.guest?.reply;
  const [name, setName] = useState(site.guest?.name ?? '');
  const [phone, setPhone] = useState('');
  const [answers, setAnswers] = useState<Record<string, { status: RsvpStatus; headcount: number }>>(
    Object.fromEntries(
      site.functions.map((f) => {
        const before = reply?.responses.find((r) => r.functionId === f.id);
        return [f.id, { status: before?.status ?? 'yes', headcount: Math.min(before?.headcount || 2, maxPax) }];
      }),
    ),
  );
  const [meal, setMeal] = useState<string>(reply?.mealPreference ?? '');
  const [stay, setStay] = useState(reply?.needsAccommodation ?? false);
  const [note, setNote] = useState(reply?.note ?? '');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const thanks = useRef<HTMLDivElement>(null);
  // The thank-you is much shorter than the form, so the page moves up under the guest: bring it to them.
  useEffect(() => {
    if (state !== 'done') return;
    thanks.current?.focus({ preventScroll: true });
    thanks.current?.scrollIntoView({ block: 'center' });
  }, [state]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (preview) return;
    const digits = phone.replace(/\D/g, '').length;
    if (!site.guest && (digits < 10 || digits > 15)) {
      setError(t('Enter a valid mobile number.', 'सही मोबाइल नंबर लिखें।'));
      setState('error');
      return;
    }
    setState('sending');
    try {
      await postJson(
        `/api/public/events/${site.event.slug}/rsvp`,
        {
          guestToken,
          key: accessKey,
          name,
          phone: phone || undefined,
          responses: Object.entries(answers).map(([functionId, a]) => ({ functionId, ...a })),
          mealPreference: meal || undefined,
          needsAccommodation: site.event.settings.askAccommodation ? stay : undefined,
          note: note || undefined,
        },
        t('Could not send your reply.', 'आपका जवाब नहीं भेजा जा सका।'),
      );
      setState('done');
    } catch (err) {
      // Network drops used to leave the button stuck on "sending"; now the guest can retry.
      setError(guestError(err, t));
      setState('error');
    }
  }

  if (state === 'done') {
    return (
      <div ref={thanks} tabIndex={-1} className="rounded-[22px] inv-card bg-[var(--inv-surface)] p-8 text-center text-[var(--inv-on-surface)] outline-none" role="status">
        <p className="inv-display inv-enter text-3xl">{t('Thank you, {name}!', 'धन्यवाद, {name}!', { name })}</p>
        <p className="mt-2">{t('Your reply has been sent to the family. You can open this link again to change it.', 'आपका जवाब परिवार तक पहुँच गया है। बदलने के लिए यह लिंक फिर खोलें।')}</p>
      </div>
    );
  }

  // The API refuses replies after this: say so before the guest fills the form in.
  const deadline = site.event.settings.rsvpDeadline;
  if (deadline && Date.parse(deadline) < Date.now()) {
    return (
      <div className="rounded-[22px] inv-card bg-[var(--inv-surface)] p-8 text-center text-[var(--inv-on-surface)]">
        <p className="inv-display text-3xl">{t('Replies are closed', 'जवाब देने का समय समाप्त')}</p>
        <p className="mt-2">
          {t('The last day to reply was {date}. Please call the family to let them know.', 'जवाब देने की आख़िरी तारीख {date} थी। कृपया परिवार को फ़ोन करके बताएँ।', { date: fmt.short.format(new Date(deadline)) })}
        </p>
      </div>
    );
  }

  const field = 'h-12 w-full rounded-[12px] border-2 inv-line bg-transparent px-3 text-inherit focus:border-current focus:outline-none';

  return (
    <div className="rounded-[22px] inv-card bg-[var(--inv-surface)] p-6 text-[var(--inv-on-surface)] sm:p-8">
      <p className="inv-display text-3xl">{t('Will you join us?', 'क्या आप पधारेंगे?')}</p>
      {reply && <p className="mt-2 text-sm opacity-75">{t('You have already replied. Change anything below and send it again.', 'आप जवाब दे चुके हैं। बदलना हो तो नीचे बदलकर फिर भेजें।')}</p>}
      <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
        {!site.guest && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 font-semibold">
              {t('Your name', 'आपका नाम')}
              <input className={`${field} font-normal`} required maxLength={100} autoComplete="name" autoCapitalize="words" enterKeyHint="next" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5 font-semibold">
              {t('Mobile', 'मोबाइल')}
              <input className={`${field} font-normal`} required type="tel" autoComplete="tel" enterKeyHint="next" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
          </div>
        )}

        {site.functions.map((f) => {
          const a = answers[f.id]!;
          return (
            <fieldset key={f.id} className="rounded-[14px] border-2 inv-line p-4">
              <legend className="px-1 text-lg font-semibold">{f.name}</legend>
              <div className="flex flex-wrap gap-2">
                {(['yes', 'maybe', 'no'] as const).map((s) => (
                  <label
                    key={s}
                    className="cursor-pointer rounded-full border-2 inv-line px-4 py-2 has-[:checked]:border-[var(--inv-primary)] has-[:checked]:bg-[var(--inv-primary)] has-[:checked]:text-[var(--inv-on-primary)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-current"
                  >
                    <input
                      type="radio"
                      className="sr-only"
                      name={`s-${f.id}`}
                      checked={a.status === s}
                      onChange={() => setAnswers({ ...answers, [f.id]: { ...a, status: s } })}
                    />
                    {LABELS[s]}
                  </label>
                ))}
              </div>
              {a.status !== 'no' && (
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span id={`pax-${f.id}`}>{t('People', 'कितने लोग')}</span>
                  <div role="group" aria-labelledby={`pax-${f.id}`} className="flex items-center rounded-full border-2 inv-line">
                    <button
                      type="button"
                      aria-label={t('One less', 'एक कम')}
                      aria-disabled={a.headcount <= 1}
                      onClick={() => setAnswers({ ...answers, [f.id]: { ...a, headcount: Math.max(1, a.headcount - 1) } })}
                      className="grid size-11 place-items-center rounded-full transition-transform active:scale-90 aria-disabled:opacity-30"
                    >
                      <Minus className="size-5" aria-hidden />
                    </button>
                    <output aria-live="polite" className="w-8 text-center text-lg font-semibold tabular-nums">
                      {a.headcount}
                    </output>
                    <button
                      type="button"
                      aria-label={t('One more', 'एक और')}
                      aria-disabled={a.headcount >= maxPax}
                      onClick={() => setAnswers({ ...answers, [f.id]: { ...a, headcount: Math.min(maxPax, a.headcount + 1) } })}
                      className="grid size-11 place-items-center rounded-full transition-transform active:scale-90 aria-disabled:opacity-30"
                    >
                      <Plus className="size-5" aria-hidden />
                    </button>
                  </div>
                </div>
              )}
            </fieldset>
          );
        })}

        {site.event.settings.askMealPreference && (
          <label className="flex flex-col gap-1.5 font-semibold">
            {t('Food preference', 'भोजन की पसंद')}
            <Select variant="plain" className={`${field} font-normal`} value={meal} onChange={(e) => setMeal(e.target.value)}>
              <option value="">{t('No preference', 'कोई ख़ास पसंद नहीं')}</option>
              {MEAL_PREFERENCES.map((m) => (
                <option key={m} value={m}>
                  {MEAL[m]}
                </option>
              ))}
            </Select>
          </label>
        )}
        {site.event.settings.askAccommodation && (
          <label className="flex items-center gap-3">
            <input type="checkbox" className="size-5" checked={stay} onChange={(e) => setStay(e.target.checked)} />
            {t('I need a place to stay', 'मुझे ठहरने की जगह चाहिए')}
          </label>
        )}
        <label className="flex flex-col gap-1.5 font-semibold">
          {t('Message for the family (optional)', 'परिवार के लिए संदेश (वैकल्पिक)')}
          <textarea className={`${field} h-auto min-h-20 py-2 font-normal`} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>

        {state === 'error' && (
          <p className="text-[var(--inv-error)]" role="alert">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={state === 'sending' || preview}
          className="h-14 rounded-full bg-[var(--inv-primary)] text-lg font-semibold text-[var(--inv-on-primary)] disabled:opacity-60"
        >
          {state === 'sending' ? t('Sending…', 'भेज रहे हैं…') : t('Send reply', 'जवाब भेजें')}
        </button>
      </form>
    </div>
  );
}
