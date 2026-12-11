'use client';

import { coverPageIndex, type LanguageCode } from '@cardai/shared';
import { clsx } from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DemoGuard } from '@/components/design/demo-guard';
import { DesignView } from '@/components/design/design-view';
import { PagerDots, PageSwiper } from '@/components/ui/page-swiper';
import { inLanguage, useDraft } from './draft-store';
import { useDraftDesign } from './use-draft-design';

/**
 * The draft rendered on a template (the chosen one by default), with page arrows + dots.
 * `language` previews it in another language (a design is shown in the language it will start in).
 */
export function DraftPreview({ templateId, language, className }: { templateId?: string; language?: LanguageCode; className?: string }) {
  const store = useDraft();
  const d = useMemo(() => (language && language !== store.language ? { ...store, language, ...inLanguage(store, language) } : store), [store, language]);
  const { doc, data } = useDraftDesign(d, templateId ?? d.templateId);
  // Open on the cover (names + date), not the blessing page.
  const [page, setPage] = useState<number | null>(null);
  const n = doc.pages.length;
  const current = Math.min(page ?? coverPageIndex(doc), n - 1);

  return (
    <div className={className}>
      <div className="group relative">
        {/* Swipe between pages (arrows on hover-capable screens). Not saved yet: each page is a live
            demo with a light watermark (the real files come on share / download). */}
        <PageSwiper
          items={doc.pages}
          index={current}
          onIndexChange={setPage}
          getKey={(p) => p.id}
          label="Pages"
          className="rounded-xl"
          placeholder={<div className="skeleton aspect-[9/16] w-full rounded-xl" />}
          render={(p) => (
            <DemoGuard className="overflow-hidden rounded-xl">
              <DesignView page={p} data={data} language={d.language} />
            </DemoGuard>
          )}
        />
        {n > 1 && (
          <>
            <PageArrow side="left" disabled={current === 0} onClick={() => setPage(current - 1)} />
            <PageArrow side="right" disabled={current === n - 1} onClick={() => setPage(current + 1)} />
          </>
        )}
      </div>
      <div className="mt-2">
        <PagerDots count={n} index={current} onSelect={setPage} label={(i) => `Page ${i + 1} of ${n}`} />
      </div>
    </div>
  );
}

/** The draft's cover as a small live thumbnail (the wizard's dock on phones). */
export function DraftThumb({ className }: { className?: string }) {
  const d = useDraft();
  const { doc, data } = useDraftDesign(d);
  return (
    <div className={className}>
      <DesignView page={doc.pages[coverPageIndex(doc)] ?? doc.pages[0]!} data={data} language={d.language} className="overflow-hidden rounded-[4px]" />
    </div>
  );
}

function PageArrow({ side, disabled, onClick }: { side: 'left' | 'right'; disabled: boolean; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={side === 'left' ? 'Previous page' : 'Next page'}
      className={clsx(
        'absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-surface/95 text-ink transition-opacity disabled:opacity-0',
        side === 'left' ? 'left-2' : 'right-2',
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}
