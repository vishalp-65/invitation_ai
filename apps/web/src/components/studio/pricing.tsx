import { formatINR, FREE_PLAN, type PricedProduct } from '@cardai/shared';
import { clsx } from 'clsx';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { Frame, Kicker } from './frame';
import { ArtImage } from './primitives';
import { reveal, revealStep } from './reveal';

/** Splits "Card + Video + Site Premium" / "HD card, no watermark" into bullet points. */
const bullets = (d: string) =>
  d
    .split(/\s*(?:,|\+|:|;)\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .slice(0, 7);

/** "Free to make. Pay for HD." — live prices from the offers API. */
export function StudioPricing({ hi, plans }: { hi: boolean; plans: PricedProduct[] }) {
  return (
    <section id="pricing" className="relative py-16 sm:py-24 lg:py-32">
      <Frame>
        <div className="mb-10 grid gap-8 sm:mb-16 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Kicker className="mb-8">{hi ? 'क़ीमत' : 'Pricing'}</Kicker>
            <h2 className={clsx('display-xl', reveal())}>
              <span className="sr-only">
                {hi ? 'निमंत्रण कार्ड की कीमत: बनाना मुफ़्त, HD के लिए भुगतान' : 'Invitation maker pricing: free to make, pay for HD'}
              </span>
              <span aria-hidden>
                {hi ? 'बनाना मुफ़्त।' : 'Free to make.'}
                <br />
                <span className="text-ink-soft">{hi ? 'HD के लिए भुगतान।' : 'Pay for HD.'}</span>
              </span>
            </h2>
            <p className={clsx('mt-5 max-w-lg text-lg sm:mt-8 sm:text-xl leading-relaxed text-ink-soft', reveal('none'))}>
              {hi
                ? 'हर डिज़ाइन देखिए और वॉटरमार्क वाला कार्ड व वेबसाइट मुफ़्त में शेयर कीजिए। एक बार का भुगतान, कोई सब्सक्रिप्शन नहीं।'
                : 'Preview every design and share a watermarked card and website for free. One-time payment, no subscription.'}
            </p>
          </div>
          <div className="art-wrap-all parallax relative h-64 sm:h-80 lg:col-span-5 lg:h-auto">
            <ArtImage name="pricing-elephant" collapse className={clsx('absolute inset-0', reveal('none'))} imgClassName="object-contain" />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 xl:gap-3">
          {/* Free first: the headline promises "free to make", so show exactly what that includes. */}
          <div
            className={clsx('relative flex flex-col rounded-[var(--radius-card)] border border-ink/10 bg-surface', reveal('lg'))}
          >
            <div className="flex flex-1 flex-col p-5 sm:p-8 xl:p-6">
              {/* Phones: name and price share a row, so all the plans fit in a couple of screens. */}
              <h3 className="font-display text-2xl font-normal sm:border-b sm:border-ink/10 sm:pb-6 sm:text-3xl xl:text-2xl">{hi ? 'फ्री' : 'Free'}</h3>
              <div className="mb-5 max-sm:absolute max-sm:right-5 max-sm:top-5 max-sm:text-right sm:my-6">
                <span className="font-display text-3xl sm:text-5xl">₹0</span>
                <p className="mt-1 sm:mt-2 font-mono text-xs text-ink-soft">{hi ? 'कोई कार्ड डिटेल नहीं चाहिए' : 'no card details needed'}</p>
              </div>
              <ul className="mb-5 mt-10 space-y-2 sm:mb-8 sm:mt-0 sm:space-y-3">
                {(hi
                  ? [
                      'हर डिज़ाइन का असीमित प्रीव्यू',
                      `${FREE_PLAN.images} कार्ड और ${FREE_PLAN.videos} वीडियो, हल्के वॉटरमार्क के साथ`,
                      `निमंत्रण वेबसाइट, पहले ${FREE_PLAN.siteVisitors} लोगों के लिए पूरी`,
                      '12 भाषाओं में AI शब्द',
                    ]
                  : [
                      'Unlimited previews in every design',
                      `${FREE_PLAN.images} cards and ${FREE_PLAN.videos} video, with a small watermark`,
                      `Invitation website, in full for the first ${FREE_PLAN.siteVisitors} people`,
                      'AI wording in 12 languages',
                    ]
                ).map((b) => (
                  <li key={b} className="flex items-start gap-3">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span className="text-sm text-ink-soft">{b}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/create"
                className="press group mt-auto flex w-full items-center justify-center gap-2 rounded-full border border-ink/20 py-3 text-sm sm:py-3.5 font-medium text-ink transition-colors hover:border-ink hover:bg-ink/5"
              >
                {hi ? 'फ्री में शुरू करें' : 'Start free'}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
          {plans.map((p, k) => (
            <div
              key={p.code}
              className={clsx(
                'relative flex flex-col rounded-[var(--radius-card)] border bg-surface',
                p.highlight ? 'border-primary ring-1 ring-primary' : 'border-ink/10',
                reveal('lg'),
              )}
              style={revealStep(k + 1)}
            >
              {p.highlight && (
                <div className="absolute -top-4 inset-x-6 flex justify-center">
                  <span className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-1.5 text-[0.8125rem] font-medium text-on-primary">
                    <Sparkles className="size-3" />
                    {hi ? 'सबसे ज़्यादा चुना गया' : 'Most chosen'}
                  </span>
                </div>
              )}
              <div className="flex flex-1 flex-col p-5 sm:p-8 xl:p-6">
                <h3 className="font-display text-2xl font-normal max-sm:max-w-[55%] sm:border-b sm:border-ink/10 sm:pb-6 sm:text-3xl xl:text-2xl">{p.name}</h3>
                <div className="mb-5 max-sm:absolute max-sm:right-5 max-sm:top-5 max-sm:text-right sm:my-6">
                  <div className="flex items-baseline gap-2 max-sm:flex-row-reverse">
                    <span className="font-display text-3xl sm:text-5xl">{formatINR(p.pricePaise)}</span>
                    {p.wasPaise && <s className="text-sm text-ink-soft">{formatINR(p.wasPaise)}</s>}
                  </div>
                  <p className="mt-1 font-mono text-xs text-ink-soft sm:mt-2">{hi ? 'प्रति निमंत्रण, एक बार' : 'per invitation, one time'}</p>
                </div>
                <ul className="mb-5 mt-10 space-y-2 sm:mb-8 sm:mt-0 sm:space-y-3">
                  {bullets(p.description).map((b) => (
                    <li key={b} className="flex items-start gap-3">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span className="text-sm text-ink-soft">{b}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/create"
                  className={clsx(
                    'press group mt-auto flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm sm:py-3.5 font-medium transition-colors',
                    p.highlight ? 'bg-primary text-on-primary hover:bg-primary-hover' : 'border border-ink/20 text-ink hover:border-ink hover:bg-ink/5',
                  )}
                >
                  {/* Five columns are too narrow for the plan name; screen readers still hear it. */}
                  <span>{hi ? <><span className="xl:sr-only">{p.name} </span>चुनें</> : <>Choose<span className="xl:sr-only"> {p.name}</span></>}</span>
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        <div className={clsx('mt-10 flex flex-col gap-6 sm:mt-16 border-t border-ink/10 pt-12 lg:flex-row lg:items-center lg:justify-between', reveal('none'))}>
          <div className="flex flex-wrap gap-6 text-sm text-ink-soft">
            {(hi ? ['बनाना मुफ़्त', 'इवेंट तक असीमित बदलाव', 'UPI और कार्ड से भुगतान'] : ['Free to make', 'Unlimited edits until the event', 'Pay by UPI or card']).map((t) => (
              <span key={t} className="flex items-center gap-2">
                <Check className="size-4 text-primary" />
                {t}
              </span>
            ))}
          </div>
          <Link href="/pricing" className="tap-pad text-sm underline underline-offset-4 transition-colors hover:text-ink">
            {hi ? 'सभी प्लान की तुलना करें' : 'Compare all plans'}
          </Link>
        </div>
      </Frame>
    </section>
  );
}
