'use client';

import { usesWhatsApp, WHATSAPP_TEXT_MAX } from '@cardai/shared';
import { clsx } from 'clsx';
import { Field, Input, Textarea } from '@/components/ui/field';
import { AiAssist } from './ai-assist';
import { BodyEditor } from './body-editor';
import { Group } from './group';
import { hasHindi, hindiIncomplete, type HindiDraft, type Locale, type MessageDraft } from './message-draft';

export function MessageFields({
  value,
  onChange,
  disabled,
  coupons,
  start = 1,
  lang = 'en',
  onLang,
}: {
  value: MessageDraft;
  onChange: (p: Partial<MessageDraft>) => void;
  disabled?: boolean;
  coupons?: Array<{ code: string; active: boolean }>;
  start?: number;
  /** Which version is being edited; the preview follows it. */
  lang?: Locale;
  onLang?: (l: Locale) => void;
}) {
  const n = (i: number) => String(start + i).padStart(2, '0');
  const isReport = value.type === 'invitation_report';
  const hi = lang === 'hi';
  // In Hindi mode the text fields edit the Hindi version; links, images and codes stay shared.
  const v = hi ? value.hi : value;
  const set = (p: Partial<HindiDraft>) => (hi ? onChange({ hi: { ...value.hi, ...p } }) : onChange(p));
  const langSwitch = onLang && (
    <div className="flex gap-1" role="group" aria-label="Message language">
      {(['en', 'hi'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onLang(l)}
          aria-pressed={lang === l}
          className={clsx('h-7 rounded px-2.5 text-xs transition-colors', lang === l ? 'bg-primary text-on-primary' : 'text-ink-soft hover:bg-ink/[0.06] hover:text-ink')}
        >
          {l === 'en' ? 'English' : `हिंदी${hasHindi(value.hi) ? ' ✓' : ''}`}
        </button>
      ))}
    </div>
  );
  return (
    <>
      {hi && (
        <p className="-mb-1 rounded-[var(--radius-control)] border border-ink/10 bg-surface px-3 py-2 text-xs leading-relaxed text-ink-soft">
          Hindi version for people whose language is Hindi. Leave it empty and they get the English text. Links, banner, coupon and variables are shared.
          {hindiIncomplete(value) && <span className="block text-sindoor">Fill the subject, heading and body, or it will not be used.</span>}
        </p>
      )}
      {!disabled && <AiAssist value={value} onChange={onChange} />}
      <Group n={n(0)} title="Inbox" aside={langSwitch}>
        <Field label="Subject" hint={`${v.subject.length}/150 · Under 60 characters reads best on phones.`}>
          {(id) => <Input id={id} lang={lang} value={v.subject} maxLength={150} onChange={(e) => set({ subject: e.target.value })} placeholder={hi ? value.subject || 'शादी का मौसम: वीडियो निमंत्रण पर 25% छूट' : 'Wedding season: 25% off video invites'} />}
        </Field>
        <Field label="Preview line (optional)" hint="Grey text shown after the subject in Gmail.">
          {(id) => <Input id={id} lang={lang} value={v.preheader} maxLength={160} onChange={(e) => set({ preheader: e.target.value })} placeholder={hi ? value.preheader : undefined} />}
        </Field>
      </Group>

      <Group n={n(1)} title="Message">
        <Field label="Heading">{(id) => <Input id={id} lang={lang} value={v.heading} maxLength={150} onChange={(e) => set({ heading: e.target.value })} placeholder={hi ? value.heading : 'Wedding season is here'} />}</Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Body</span>
          <BodyEditor key={lang} value={v.body} onChange={(body) => set({ body })} disabled={disabled} />
          <span className="text-xs text-ink-soft">
            A greeting with their first name is added for you, in their language.{isReport && ' Each host’s own invitation numbers are added below your text.'}
          </span>
        </div>
        <Field label="Banner image (optional)" hint="A https:// image link shown at the top. 1200×600 works well.">
          {(id) => <Input id={id} value={value.heroImageUrl} maxLength={1000} onChange={(e) => onChange({ heroImageUrl: e.target.value })} placeholder="https://…" />}
        </Field>
        {value.type === 'offer' && (
          <Field label="Coupon code (optional)" hint="Shown in a large box. Must exist under Offers & pricing.">
            {(id) => (
              <>
                <Input id={id} list="coupon-codes" value={value.couponCode} onChange={(e) => onChange({ couponCode: e.target.value.toUpperCase() })} className="font-mono tracking-wide" />
                <datalist id="coupon-codes">
                  {coupons?.filter((c) => c.active).map((c) => <option key={c.code} value={c.code} />)}
                </datalist>
              </>
            )}
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
          <Field label="Button text">{(id) => <Input id={id} lang={lang} value={v.ctaLabel} maxLength={40} onChange={(e) => set({ ctaLabel: e.target.value })} placeholder={hi ? value.ctaLabel || 'डिज़ाइन देखें' : 'Browse designs'} />}</Field>
          <Field label="Button link" hint="/templates, a https:// link, or {{eventLink}}.">
            {(id) => <Input id={id} value={value.ctaUrl} maxLength={500} onChange={(e) => onChange({ ctaUrl: e.target.value })} />}
          </Field>
        </div>
      </Group>
      {usesWhatsApp(value.channel) && (
        <Group n={n(2)} title="WhatsApp message">
          <Field
            label={hi ? 'WhatsApp text (Hindi)' : 'WhatsApp text'}
            hint={`${v.whatsappText.length}/${WHATSAPP_TEXT_MAX} · One paragraph; *bold* and {{variables}} work. Leave empty to use the heading, body and button. The template footer adds "Reply STOP to opt out".`}
          >
            {(id) => (
              <Textarea
                id={id}
                lang={lang}
                rows={4}
                value={v.whatsappText}
                maxLength={WHATSAPP_TEXT_MAX}
                disabled={disabled}
                onChange={(e) => set({ whatsappText: e.target.value })}
                placeholder={hi ? value.whatsappText || 'खाली छोड़ें तो ईमेल से बन जाएगा' : 'Hi {{firstName}}, wedding season offer: 25% off video invites till Sunday with code *SHAADI25*. https://noyta.in/designs'}
              />
            )}
          </Field>
        </Group>
      )}
    </>
  );
}
