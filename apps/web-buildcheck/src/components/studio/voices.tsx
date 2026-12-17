import { clsx } from 'clsx';
import { TESTIMONIALS } from '@/features/testimonials/data';
import { Frame, Kicker } from './frame';
import { CardShot } from './primitives';
import { reveal, revealStep } from './reveal';

/**
 * "From families who used it": real, consented quotes from features/testimonials/data.ts.
 * Renders nothing until that list has entries.
 */
export function StudioVoices({ hi }: { hi: boolean }) {
  if (TESTIMONIALS.length === 0) return null;
  const items = TESTIMONIALS.slice(0, 6);

  return (
    <section id="families" aria-labelledby="families-title" className="relative overflow-clip py-16 sm:py-24 lg:py-32">
      <Frame>
        <div className="mb-10 lg:mb-14">
          <Kicker className="mb-6">{hi ? 'परिवारों की बात' : 'From families'}</Kicker>
          <h2 id="families-title" className={clsx('display-md', reveal())}>
            {hi ? 'जिन्होंने भेजा,' : 'Sent by families,'}
            <br />
            <span className="text-ink-soft">{hi ? 'उन्हीं के शब्दों में।' : 'in their own words.'}</span>
          </h2>
        </div>
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((t, k) => (
            <li
              key={`${t.name}-${k}`}
              className={clsx('flex flex-col justify-between gap-6 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-6 sm:p-7', reveal('sm'))}
              style={revealStep(k)}
            >
              <blockquote lang={t.lang} className="text-lg leading-relaxed">
                “{t.quote}”
              </blockquote>
              <div className="flex items-center gap-3">
                {t.design && <CardShot id={t.design} sizes="40px" className="w-10 shrink-0 border border-ink/10" />}
                <span className="text-sm">
                  {t.name}, {t.place}
                  <span className="block font-mono text-xs text-ink-soft">{t.made}</span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Frame>
    </section>
  );
}
