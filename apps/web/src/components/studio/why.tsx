import { clsx } from 'clsx';
import { EyeOff, KeyRound, Languages, Lock, Mic, Trash2 } from 'lucide-react';
import { Frame, Kicker } from './frame';
import { reveal, revealStep } from './reveal';

type Row = { label: string; printed: string; designer: string; noyta: string };

const ROWS_EN: Row[] = [
  { label: 'Ready in', printed: '1–2 weeks', designer: 'A few days', noyta: 'About 2 minutes' },
  { label: 'What you get', printed: 'Paper cards', designer: 'One image or PDF', noyta: 'Card, video invite and RSVP website' },
  { label: 'Changing a date or venue', printed: 'Reprint', designer: 'Pay for a revision', noyta: 'Edit any time, same link' },
  { label: 'Knowing who is coming', printed: 'Phone calls', designer: 'Phone calls', noyta: 'Live replies per function' },
  { label: 'Your language and script', printed: 'Depends on the press', designer: 'Depends on the designer', noyta: '12 Indian languages' },
  { label: 'Cost', printed: 'Per card, plus delivery', designer: 'Per design', noyta: 'Free to start; pay once for HD and RSVP' },
];

const ROWS_HI: Row[] = [
  { label: 'तैयार होने में', printed: '1–2 हफ़्ते', designer: 'कुछ दिन', noyta: 'लगभग 2 मिनट' },
  { label: 'क्या मिलता है', printed: 'काग़ज़ के कार्ड', designer: 'एक इमेज या PDF', noyta: 'कार्ड, वीडियो और RSVP वेबसाइट' },
  { label: 'तारीख़ या जगह बदलनी हो', printed: 'दोबारा छपाई', designer: 'बदलाव का अलग पैसा', noyta: 'कभी भी बदलें, वही लिंक' },
  { label: 'कौन आ रहा है', printed: 'फ़ोन करके पूछिए', designer: 'फ़ोन करके पूछिए', noyta: 'हर समारोह के लाइव जवाब' },
  { label: 'आपकी भाषा और लिपि', printed: 'प्रेस पर निर्भर', designer: 'डिज़ाइनर पर निर्भर', noyta: '12 भारतीय भाषाएँ' },
  { label: 'ख़र्च', printed: 'हर कार्ड + डिलीवरी', designer: 'हर डिज़ाइन का', noyta: 'शुरुआत मुफ़्त; HD और RSVP के लिए एक बार भुगतान' },
];

/**
 * "Why Noyta": an honest comparison with the two things families use today (printed cards and a
 * designer's PDF), then the built-in features people ask about: AI wording, scripts and privacy.
 * Qualitative on the alternatives: no invented prices or numbers for other services.
 */
export function StudioWhy({ hi }: { hi: boolean }) {
  const rows = hi ? ROWS_HI : ROWS_EN;
  const cols = hi ? ['छपे कार्ड', 'डिज़ाइनर का PDF', 'नोयटा'] : ['Printed cards', 'Designer PDF', 'Noyta'];
  const perks = [
    { Icon: Mic, t: hi ? 'बोलकर शब्द लिखवाएँ' : 'Wording from a voice note', d: hi ? 'किसी भी भाषा में बोलिए, AI आदर भरे पारंपरिक शब्द लिख देगा।' : 'Speak in any language and AI writes respectful, traditional wording.' },
    { Icon: Languages, t: hi ? 'सही लिपि अपने-आप' : 'Names in the right script', d: hi ? 'नाम अंग्रेज़ी में लिखिए, हिन्दी, मराठी या तमिल में अपने-आप बदलेंगे।' : 'Type names in English; they convert to Hindi, Marathi, Tamil and more.' },
    { Icon: Lock, t: hi ? 'निजी लिंक' : 'Private links', d: hi ? 'निमंत्रण सिर्फ़ उन्हीं को दिखता है जिन्हें आप लिंक भेजते हैं।' : 'Only people you send the link to can see your invitation.' },
    { Icon: EyeOff, t: hi ? 'मेहमानों को विज्ञापन नहीं' : 'No ads for your guests', d: hi ? 'मेहमान सिर्फ़ आपका निमंत्रण देखते हैं।' : 'Guests see your invitation and nothing else.' },
    { Icon: KeyRound, t: hi ? 'पासवर्ड नहीं' : 'No passwords', d: hi ? 'ईमेल या WhatsApp कोड, या Google से लॉग इन।' : 'Sign in with an email or WhatsApp code, or Google.' },
    { Icon: Trash2, t: hi ? 'कभी भी हटाएँ' : 'Delete any time', d: hi ? 'निमंत्रण और मेहमान सूची जब चाहें मिटा दें।' : 'Remove an invitation and its guest list whenever you like.' },
  ];

  return (
    <section id="why-noyta" aria-labelledby="why-title" className="relative overflow-clip bg-sand py-16 sm:py-24 lg:py-32">
      <Frame>
        <div className="mb-8 grid items-end gap-5 sm:mb-12 lg:mb-16 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Kicker className="mb-6">{hi ? 'नोयटा क्यों' : 'Why Noyta'}</Kicker>
            <h2 id="why-title" className={clsx('display-md', reveal())}>
              {hi ? 'छपे कार्ड से तेज़,' : 'Faster than print,'}
              <br />
              <span className="text-ink-soft">{hi ? 'और कहीं ज़्यादा काम का।' : 'and far more useful.'}</span>
            </h2>
          </div>
          <p className={clsx('text-lg leading-relaxed text-ink-soft lg:col-span-5 lg:pb-2', reveal('sm'))}>
            {hi
              ? 'ज़्यादातर परिवार आज भी कार्ड छपवाते हैं या किसी डिज़ाइनर से PDF बनवाते हैं। नोयटा पर वही सुंदर निमंत्रण मिनटों में बनता है, और मेहमानों के जवाब भी साथ आते हैं।'
              : 'Most families still print cards or pay a designer for a PDF. Noyta gives you the same beautiful invitation in minutes, and collects your guests’ replies too.'}
          </p>
        </div>

        {/* Desktop / tablet: a real table. */}
        <div className={clsx('overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface max-md:hidden', reveal('lg'))}>
          <table className="w-full text-left text-[0.9375rem]">
            <caption className="sr-only">{hi ? 'छपे कार्ड, डिज़ाइनर PDF और नोयटा की तुलना' : 'Printed cards, a designer PDF and Noyta compared'}</caption>
            <thead>
              <tr className="border-b border-ink/10">
                <th scope="col" className="w-[28%] px-6 py-4 font-mono text-xs font-normal text-ink-soft" />
                {cols.map((c, k) => (
                  <th key={c} scope="col" className={clsx('px-6 py-4 text-sm font-medium', k === 2 ? 'bg-primary text-on-primary' : 'text-ink-soft')}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-b border-ink/10 last:border-0">
                  <th scope="row" className="px-6 py-4 font-medium">{r.label}</th>
                  <td className="px-6 py-4 text-ink-soft">{r.printed}</td>
                  <td className="px-6 py-4 text-ink-soft">{r.designer}</td>
                  <td className="bg-primary/[0.07] px-6 py-4 font-medium">{r.noyta}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Phones: the same rows in one panel, Noyta's answer first. */}
        <ul className="divide-y divide-ink/10 rounded-[var(--radius-card)] border border-ink/10 bg-surface px-4 md:hidden">
          {rows.map((r) => (
            <li key={r.label} className="py-3.5">
              <p className="text-xs text-ink-soft">{r.label}</p>
              <p className="mt-1 font-medium text-primary">{r.noyta}</p>
              <p className="mt-1 text-[0.8125rem] leading-snug text-ink-soft">
                {cols[0]}: {r.printed} · {cols[1]}: {r.designer}
              </p>
            </li>
          ))}
        </ul>

        <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-7 sm:mt-12 sm:gap-x-8 sm:gap-y-8 lg:mt-16 lg:grid-cols-3">
          {perks.map(({ Icon, t, d }, k) => (
            <li key={t} className={clsx('flex gap-3 max-sm:flex-col sm:gap-4', reveal('sm'))} style={revealStep(k)}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full border border-ink/10 bg-surface">
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <div>
                <h3 className="font-medium">{t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft sm:text-base">{d}</p>
              </div>
            </li>
          ))}
        </ul>
      </Frame>
    </section>
  );
}
