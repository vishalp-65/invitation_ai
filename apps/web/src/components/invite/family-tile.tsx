'use client';

import { sampleInviteProps, type TemplateDefinition } from '@cardai/shared';
import { ArrowRight, Check, Crown, Eye, Film } from 'lucide-react';
import { coverOf, TemplateCover } from './template-cover';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { InviteThumb } from './lazy-player';
import { track } from '@/lib/track';
import { siteDesignOfCard } from '@/lib/design-match';
import { useL } from '@/lib/use-l';

interface Props {
  name: string;
  variants: TemplateDefinition[];
  /** Navigate on click (gallery/landing)… */
  href?: (t: TemplateDefinition) => string;
  /** …or select in place (wizard). */
  onPick?: (t: TemplateDefinition) => void;
  selectedId?: string;
  /** Above the fold: load at once instead of lazily. */
  eager?: boolean;
  /** Show a "Preview" button over the art (wizard). */
  onPreview?: (t: TemplateDefinition) => void;
  /** Wizard: a hover "use this design" button that picks and finishes in one tap. */
  onUse?: (t: TemplateDefinition) => void;
  useLabel?: string;
  /** Gallery: clicking the art opens a preview; `href` becomes a hover "Use this design" button. */
  onOpen?: (t: TemplateDefinition) => void;
  /** Show colourway count and "Signature" (a look, not a price) under the name. */
  meta?: boolean;
  hi?: boolean;
}

/**
 * One design family: a pre-rendered thumbnail (fast, CDN-cached) + colourway swatches.
 * Marketplace designs have no pre-render, so they fall back to a lazy live thumbnail.
 */
export function FamilyTile({ name, variants, href, onPick, selectedId, eager, onPreview, onUse, useLabel, onOpen, meta, hi }: Props) {
  const selectedIdx = variants.findIndex((v) => v.id === selectedId);
  const [active, setActive] = useState(selectedIdx >= 0 ? selectedIdx : 0);
  useEffect(() => {
    if (selectedIdx >= 0) setActive(selectedIdx);
  }, [selectedIdx]);

  const t = variants[active] ?? variants[0]!;
  const isSelected = selectedIdx >= 0;
  const L = useL();
  // Gallery: say when this card has a video and website in the same art (others get a suggested one).
  const matched = meta && siteDesignOfCard(t);

  const art = (
    <div className="template-card bg-ink/[0.04]" data-selected={isSelected || undefined}>
      {t.source === 'marketplace' ? (
        <InviteThumb props={sampleInviteProps(t, 'en')} />
      ) : t.doc ? (
        <TemplateCover id={t.id} name={t.name} coverPage={coverOf(t.doc)} />
      ) : (
        <TemplateCover
          id={t.id}
          name={t.name}
          sizes="(max-width: 640px) 46vw, 200px"
          eager={eager}
        />
      )}
      {t.premium && (
        <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 font-mono text-[0.6875rem] uppercase tracking-wider text-white backdrop-blur">
          <Crown className="size-3 text-amber" /> {hi ? 'सिग्नेचर' : 'Signature'}
        </span>
      )}
      {matched && !isSelected && (
        <span className="absolute left-2 top-2 grid size-6 place-items-center rounded-full bg-black/60 text-white backdrop-blur" title={L('Matching video and website')}>
          <Film className="size-3" aria-hidden />
          <span className="sr-only">{L('+ Video & site')}</span>
        </span>
      )}
      {isSelected && (
        <span className="absolute left-2 top-2 inline-flex h-7 animate-pop items-center gap-1 rounded-full bg-primary pl-1.5 pr-2.5 font-mono text-[0.6875rem] uppercase tracking-wider text-on-primary">
          <Check className="size-3.5" strokeWidth={2.5} aria-hidden /> Selected
        </span>
      )}
    </div>
  );

  return (
    <li className="template-tile group/tile min-w-0">
      <div className="relative">
        {onOpen ? (
          <button
            type="button"
            onClick={() => {
              track('template_view', { templateId: t.id });
              onOpen(t);
            }}
            aria-label={`${hi ? 'देखें' : 'Preview'} ${name}`}
            className="group block w-full text-left"
          >
            {art}
          </button>
        ) : onPick ? (
          <button type="button" onClick={() => {
            track('template_select', { templateId: t.id });
            onPick(t);
          }} aria-pressed={isSelected} className="group block w-full text-left">
            {art}
          </button>
        ) : (
          <Link href={href?.(t) ?? '/create'} onClick={() => track('template_select', { templateId: t.id })} className="group block">
            {art}
          </Link>
        )}
        {onOpen && href && (
          <Link
            href={href(t)}
            onClick={() => track('template_select', { templateId: t.id })}
            className="absolute inset-x-2 bottom-2 hidden h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-primary text-xs font-medium text-on-primary transition-[opacity,transform] duration-200 hover:bg-primary-hover lg:inline-flex can-hover:translate-y-1 can-hover:opacity-0 can-hover:group-hover/tile:translate-y-0 can-hover:group-hover/tile:opacity-100 can-hover:focus-visible:opacity-100"
          >
            {hi ? 'यह डिज़ाइन चुनें' : 'Use this design'}
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        )}
        {onUse && (
          <button
            type="button"
            onClick={() => {
              track('template_select', { templateId: t.id, props: { oneTap: true } });
              onUse(t);
            }}
            className="absolute bottom-2.5 left-2.5 hidden h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-medium text-on-primary transition-[opacity,transform] duration-200 hover:bg-primary-hover lg:inline-flex can-hover:translate-y-1 can-hover:opacity-0 can-hover:group-hover/tile:translate-y-0 can-hover:group-hover/tile:opacity-100 can-hover:focus-visible:opacity-100"
          >
            {useLabel}
            <ArrowRight className="size-3.5" aria-hidden />
          </button>
        )}
        {onPreview && (
          <button
            type="button"
            onClick={() => {
              track('template_view', { templateId: t.id });
              onPreview(t);
            }}
            className="absolute bottom-2.5 right-2.5 inline-flex h-9 items-center gap-1.5 rounded-full bg-ivory/95 px-3.5 text-xs font-medium text-ink backdrop-blur transition-[opacity,transform] duration-200 hover:bg-surface can-hover:translate-y-1 can-hover:opacity-0 can-hover:group-hover/tile:translate-y-0 can-hover:group-hover/tile:opacity-100 can-hover:focus-visible:opacity-100"
          >
            <Eye className="size-3.5" aria-hidden />
            Preview
          </button>
        )}
      </div>
      <div className="mt-2.5 flex flex-col gap-1.5">
        <div className="min-w-0">
          <p className="truncate text-sm">{name}</p>
          {meta && (
            <p className="mt-1 truncate font-mono text-[0.6875rem] text-ink-soft">
              {variants.length > 1 ? (hi ? `${variants.length} रंग` : `${variants.length} colourways`) : hi ? '1 रंग' : '1 colourway'}
              {/* Every card design costs the same; "Signature" marks the hand-drawn ornament layer, not a price. */}
              {t.premium && (hi ? ' · सिग्नेचर' : ' · Signature')}
            </p>
          )}
        </div>
        {variants.length > 1 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${name} colours`}>
            {variants.map((v, i) => (
              <button
                key={v.id}
                type="button"
                aria-label={v.family?.variant ?? v.name}
                aria-pressed={i === active}
                onClick={() => {
                  setActive(i);
                  if (onPick && isSelected) onPick(v);
                }}
                className="size-7 rounded-full border-2 border-white shadow-[0_0_0_1px_var(--color-line)] transition-transform hover:scale-125 aria-pressed:scale-110 aria-pressed:shadow-[0_0_0_2px_var(--color-ink)] lg:size-5"
                style={{ background: `linear-gradient(135deg, ${v.theme.palette.background} 55%, ${v.theme.palette.primary} 55%)` }}
              />
            ))}
          </div>
        )}
      </div>
    </li>
  );
}
