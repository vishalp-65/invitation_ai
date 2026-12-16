'use client';

import { DESIGN_SIZE_IDS, DESIGN_SIZES, DESIGN_W, faithOf, getEventType, type DesignSize, groupByFamily, templateFaithClash, templateSampleLanguage, type TemplateDefinition } from '@cardai/shared';
import { Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState, type ReactNode } from 'react';
import { FamilyTile } from '@/components/invite/family-tile';
import { NoTemplates, TemplateSearchBar, useTemplateSearch } from '@/components/invite/template-search';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { findTemplate, useTemplates } from '@/lib/template-hooks';
import { useMediaQuery } from '@/lib/use-media-query';
import { DraftPreview } from './draft-preview';
import { useDraft } from './draft-store';
import { VideoSitePick } from './video-site-pick';

/**
 * Pick a design, last: the details are already in, so the selected design is shown live with the
 * user's own names beside the grid (desktop) or in the dock (phones). Tiles stay pre-rendered for speed.
 */
export function StepDesign({ heading, onUse, creating, useLabel }: { heading?: ReactNode; onUse: () => void; creating?: boolean; useLabel: string }) {
  const d = useDraft();
  const t = useTranslations('create');
  const hi = useLocale() === 'hi';
  const { data: templates, isLoading } = useTemplates(d.type);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const previewing = previewId ? (templates?.find((x) => x.id === previewId) ?? findTemplate(previewId)) : undefined;
  const selected = findTemplate(d.templateId);
  // Desktop shows the picked card live beside the grid, so tiles need no separate preview there.
  const wide = useMediaQuery('(min-width: 1024px)');
  const pick = (id: string) => {
    d.pickTemplate(id);
    d.set({ designChosen: true, blankSize: undefined });
  };
  const startBlank = (size: DesignSize) => {
    d.set({ designChosen: true, blankSize: size });
    onUse();
  };

  const search = useTemplateSearch(templates);
  const families = useMemo(() => {
    const list = groupByFamily(search.results);
    if (search.state.q.trim()) return list; // a typed search keeps its relevance order
    // Layered designs and the family's tradition first; designs drawn for another faith last.
    const faith = faithOf(d.type, d.community);
    const score = (vs: (typeof list)[number]['variants']) =>
      (templateFaithClash(vs[0]!.communities, faith) ? 10 : 0) + (vs[0]!.design ? 0 : 2) + (d.community && (vs[0]!.communities as string[]).includes(d.community) ? 0 : 1);
    return [...list].sort((a, b) => score(a.variants) - score(b.variants));
  }, [search.results, search.state.q, d.community, d.type]);
  // No category tabs: the occasion already narrows the designs, and its categories ("Wedding &
  // functions" on a baby shower) only added noise. Search and filters remain.
  const shown = families;
  const ev = getEventType(d.type);
  // A design starts in its own sample language unless the user picked the card language.
  const previewLanguage = (x: TemplateDefinition) => (d.languageByUser ? d.language : templateSampleLanguage(x));

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
      <div className="flex min-w-0 flex-col gap-6">
        {heading}
        <section className="flex flex-wrap items-center gap-3 rounded-xl border border-ink/10 p-3">
          <div className="min-w-0 flex-1 max-sm:basis-full">
            <h3 className="text-sm font-semibold">{t('scratchTitle')}</h3>
            <p className="text-xs text-ink-soft">{t('scratchSub')}</p>
          </div>
          <div className="flex gap-2 max-sm:w-full">
            {DESIGN_SIZE_IDS.map((s) => (
              <button key={s} type="button" disabled={creating} onClick={() => startBlank(s)} className="flex flex-col items-center max-sm:flex-1 gap-1.5 rounded-lg border border-ink/10 px-3 py-2 text-xs font-medium transition-colors hover:border-ink/40 disabled:opacity-50">
                <span className="flex h-9 items-center">
                  <span className="block h-full rounded-[3px] border border-ink/25 bg-surface" style={{ aspectRatio: `${DESIGN_W} / ${DESIGN_SIZES[s].h}` }} />
                </span>
                {DESIGN_SIZES[s].label}
              </button>
            ))}
          </div>
        </section>
        <TemplateSearchBar state={search.state} onChange={search.setState} hi={hi} compact count={shown.length} />

        {!isLoading && <p className="text-xs text-ink-soft">{t('designsFor', { n: shown.length, occasion: t(`occ.${ev.id}`) })}</p>}

        {isLoading ? (
          <ul className="template-grid" aria-busy>
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i}>
                <div className="skeleton aspect-[9/16] w-full !rounded-[var(--radius-card)]" />
                <div className="skeleton mt-3 h-4 w-2/3" />
              </li>
            ))}
          </ul>
        ) : shown.length === 0 ? (
          <NoTemplates hi={hi} onReset={search.reset} />
        ) : (
          <ul className="template-grid">
            {shown.map((f, i) => (
              <FamilyTile
                key={f.id}
                name={f.name}
                variants={f.variants}
                selectedId={d.templateId}
                // One way to choose: a tap selects (the card beside the grid / in the bar updates), then Create.
                // Phones have no card beside the grid: a tap selects it and shows it big, with your names.
                onPick={(x) => {
                  pick(x.id);
                  if (!wide) setPreviewId(x.id);
                }}
                eager={i < 4}
              />
            ))}
          </ul>
        )}
        {/* Phones and tablets: the video + website note below the cards (desktop has it beside the preview). */}
        <div className="lg:hidden">
          <VideoSiteNote />
        </div>
      </div>

      {/* Your card on the selected design, with your names: the thing being chosen. */}
      {/* Sized by the window height: the whole card and its Create button always fit on screen. */}
      <aside className="hidden lg:block">
        <div className="sticky top-[5.5rem] flex flex-col gap-3">
          <p className="flex items-center gap-2 text-sm text-ink-soft">
            <span className="size-1.5 animate-pulse rounded-full bg-primary" aria-hidden />
            {t('yourCard')}
            <span className="truncate text-ink">· {selected?.family?.name ?? selected?.name}</span>
          </p>
          <div className="editor-stage rounded-[var(--radius-card)] border border-ink/10 p-5">
            <DraftPreview key={d.templateId} className="mx-auto w-[min(100%,calc((100dvh-23rem)*0.5625))]" />
          </div>
          <Button variant="solid" className="press h-12 w-full" onClick={onUse} loading={creating}>
            <Check className="size-4" />
            {useLabel}
          </Button>
          {/* Kept small: most people pick the card and let the video + website follow it. */}
          <VideoSiteNote />
        </div>
      </aside>

      <Dialog open={Boolean(previewing)} onClose={() => setPreviewId(null)} title={previewing?.family?.name ?? previewing?.name ?? ''}>
        {previewing && (
          <div className="flex flex-col items-center gap-4">
            <DraftPreview key={previewing.id} templateId={previewing.id} language={previewLanguage(previewing)} className="w-[min(100%,290px,calc((75dvh-10rem)*0.5625))]" />
            <Button
              variant="solid"
              className="press h-12 w-full"
              loading={creating}
              onClick={() => {
                pick(previewing.id);
                setPreviewId(null);
                onUse();
              }}
            >
              <Check className="size-4" />
              {useLabel}
            </Button>
          </div>
        )}
      </Dialog>
    </div>
  );
}

/**
 * The video + website follow the card, so there is no second choice to make here. A design picked
 * in the gallery's Video / Website tab is shown (and can be changed); otherwise one quiet line.
 */
function VideoSiteNote() {
  const t = useTranslations('create');
  const picked = useDraft((s) => s.siteDesign);
  if (picked) return <VideoSitePick compact />;
  return <p className="text-xs leading-relaxed text-ink-soft">{t('vsFollows')}</p>;
}
