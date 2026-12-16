import { clsx } from 'clsx';
import { ArrowRight, Check, CheckCheck } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { Frame, Kicker } from './frame';
import { reveal, revealStep } from './reveal';

/**
 * "How it works": three steps, each with a small picture of the real screen, so people know what
 * to expect before they start. Static on purpose (no auto-advancing carousel to chase).
 */
export function StudioProcess({ hi, cta }: { hi: boolean; cta: string }) {

  const steps = hi
    ? [
        { n: '01', t: 'अवसर और डिज़ाइन चुनें', d: 'शादी, सगाई, गृह प्रवेश, जन्मदिन या पूजा। आपकी परंपरा के हिसाब से डिज़ाइन और शब्द पहले से तैयार।', v: <PickVisual hi /> },
        { n: '02', t: 'नाम, तारीख़ और जगह भरें', d: 'नाम अंग्रेज़ी में लिखिए, लिपि अपने-आप बदलेगी। हर समारोह का समय और जगह एक ही फ़ॉर्म में।', v: <FormVisual hi /> },
        { n: '03', t: 'WhatsApp पर भेजें', d: 'कार्ड, वीडियो और वेबसाइट की लिंक एक टैप में परिवार के ग्रुप में। जवाब सीधे आपकी सूची में।', v: <ShareVisual hi /> },
      ]
    : [
        { n: '01', t: 'Pick the occasion and a design', d: 'Wedding, engagement, griha pravesh, birthday or puja. Designs and wording already fit your tradition.', v: <PickVisual /> },
        { n: '02', t: 'Add names, dates and venue', d: 'Type names in English and they appear in your script. Every function’s time and place in one short form.', v: <FormVisual /> },
        { n: '03', t: 'Share on WhatsApp', d: 'Send the card, video and website link to the family group in one tap. Replies land in your guest list.', v: <ShareVisual /> },
      ];

  return (
    <section id="how-it-works" aria-labelledby="how-title" className="relative overflow-clip py-16 sm:py-24 lg:py-32">
      <Frame>
        <div className="mb-12 grid items-end gap-6 lg:mb-16 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Kicker className="mb-6">{hi ? 'कैसे काम करता है' : 'How it works'}</Kicker>
            <h2 id="how-title" className={clsx('display-md', reveal())}>
              {hi ? 'तीन आसान कदम,' : 'Three steps,'}
              <br />
              <span className="text-ink-soft">{hi ? 'दो मिनट में निमंत्रण।' : 'about two minutes.'}</span>
            </h2>
          </div>
          <p className={clsx('text-lg leading-relaxed text-ink-soft lg:col-span-5 lg:pb-2', reveal('sm'))}>
            {hi
              ? 'कोई डिज़ाइन सॉफ़्टवेयर नहीं, कोई ऐप डाउनलोड नहीं। फ़ोन के ब्राउज़र में ही बनाइए, और बनाते-बनाते लाइव प्रीव्यू देखिए।'
              : 'No design software and nothing to install. Make it in your phone’s browser and watch a live preview as you type.'}
          </p>
        </div>

        <ol className="grid gap-4 md:grid-cols-3 lg:gap-6">
          {steps.map((s, k) => (
            <li
              key={s.n}
              className={clsx('flex flex-col overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface', reveal('lg'))}
              style={revealStep(k)}
            >
              <div aria-hidden className="relative h-56 overflow-clip border-b border-ink/10 bg-sand sm:h-60">
                {s.v}
              </div>
              <div className="flex flex-1 flex-col p-6 sm:p-7">
                <span className="font-mono text-sm text-gold">{s.n}</span>
                <h3 className="mt-3 text-xl font-medium">{s.t}</h3>
                <p className="mt-2 leading-relaxed text-ink-soft">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex justify-center">
          <Link
            href="/create"
            className="press group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-medium text-on-primary transition-opacity hover:opacity-90"
          >
            {cta}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>
      </Frame>
    </section>
  );
}

// ---------------------------------------------------------------- step pictures (decorative)

function PickVisual({ hi }: { hi?: boolean }) {
  const chips = hi ? ['शादी', 'सगाई', 'हल्दी', 'जन्मदिन'] : ['Wedding', 'Engagement', 'Haldi', 'Birthday'];
  return (
    <div className="absolute inset-0 flex flex-col gap-4 p-5">
      <div className="flex flex-wrap gap-1.5">
        {chips.map((c, k) => (
          <span key={c} className={clsx('rounded-full border px-3 py-1 text-xs', k === 0 ? 'border-primary bg-primary text-on-primary' : 'border-ink/15 bg-ivory text-ink-soft')}>
            {c}
          </span>
        ))}
      </div>
      <div className="flex flex-1 items-end justify-center gap-3">
        {['raat-mahal-maroon', 'sheesh-mahal-emerald', 'gulab-ring-blush'].map((id, k) => (
          <div key={id} className={clsx('relative w-[28%] max-w-[96px] overflow-clip rounded-md border', k === 1 ? 'border-primary ring-2 ring-primary/25' : 'border-ink/10')}>
            <Image src={`/showcase/${id}.jpg`} alt="" width={432} height={768} sizes="96px" className="aspect-[9/16] object-cover" />
            {k === 1 && (
              <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-primary text-on-primary">
                <Check className="size-3" />
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function FormVisual({ hi }: { hi?: boolean }) {
  const fields = [
    { l: hi ? 'दुल्हन का नाम' : 'Bride’s name', typed: 'Priya', out: 'प्रिया' },
    { l: hi ? 'दूल्हे का नाम' : 'Groom’s name', typed: 'Rahul', out: 'राहुल' },
  ];
  return (
    <div className="absolute inset-0 flex flex-col justify-center gap-3 p-5">
      {fields.map((f) => (
        <div key={f.l} className="rounded-[var(--radius-field)] border border-ink/10 bg-ivory px-3.5 py-2.5">
          <span className="block text-[0.6875rem] text-ink-soft">{f.l}</span>
          <span className="mt-0.5 flex items-center justify-between gap-3 text-sm">
            <span>{f.typed}</span>
            <span className="inline-flex items-center gap-1.5 text-ink-soft">
              <ArrowRight className="size-3" />
              <span lang="hi" className="text-ink">{f.out}</span>
            </span>
          </span>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-[var(--radius-field)] border border-ink/10 bg-ivory px-3.5 py-2.5">
          <span className="block text-[0.6875rem] text-ink-soft">{hi ? 'तारीख़' : 'Date'}</span>
          <span className="mt-0.5 block text-sm">12 Feb 2027</span>
        </div>
        <div className="rounded-[var(--radius-field)] border border-ink/10 bg-ivory px-3.5 py-2.5">
          <span className="block text-[0.6875rem] text-ink-soft">{hi ? 'जगह' : 'Venue'}</span>
          <span className="mt-0.5 block truncate text-sm">Jaipur</span>
        </div>
      </div>
    </div>
  );
}

function ShareVisual({ hi }: { hi?: boolean }) {
  return (
    <div className="absolute inset-0 flex flex-col justify-end gap-2 bg-[#e9e3d8] p-5 dark:bg-[#0f1714]">
      <div className="flex items-center gap-2 text-xs text-ink-soft">
        <WhatsAppIcon className="size-4 text-whatsapp" />
        {hi ? 'शर्मा परिवार' : 'Sharma Family'}
      </div>
      <div className="ml-auto w-[72%] rounded-[8px] bg-[#d9fdd3] p-1.5 text-black dark:bg-[#144d37] dark:text-white">
        <div className="flex gap-2">
          <Image src="/showcase/raat-mahal-maroon.jpg" alt="" width={432} height={768} sizes="48px" className="aspect-[9/16] w-12 rounded-[var(--radius-control)] object-cover" />
          <p className="text-[0.75rem] leading-snug">
            {hi ? 'राहुल और प्रिया की शादी में आप सादर आमंत्रित हैं।' : 'You are invited to Rahul & Priya’s wedding.'}
            <span className="mt-1 block truncate text-[#027eb5] dark:text-[#53bdeb]">noyta.in/rahul-priya</span>
          </p>
        </div>
        <span className="mt-1 flex items-center justify-end gap-1 text-[0.625rem] opacity-60">
          10:24 <CheckCheck className="size-3 text-[#53bdeb]" />
        </span>
      </div>
      <div className="w-[60%] rounded-[8px] bg-white px-2.5 py-1.5 text-[0.75rem] text-black dark:bg-[#202c33] dark:text-white">
        {hi ? 'हम चारों आ रहे हैं!' : 'All four of us are coming!'}
      </div>
    </div>
  );
}
