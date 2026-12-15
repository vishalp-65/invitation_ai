'use client';

import { GallerySkeleton } from '@/components/ui/skeletons';
import {
  applyFacets,
  buildFacets,
  EVENT_TYPES,
  getSiteDesign,
  groupByFamily,
  occasionGroupOf,
  occasionOfPack,
  OCCASION_GROUPS,
  searchTemplates,
  selectionFromParams,
  selectionSize,
  tagFacetMap,
  templateFacetValues,
  templateSupportsEvent,
  visibleDesigns,
  type CompactTemplate,
  type Facet,
  type FacetSelection,
  type FilterTagDto,
  type SiteDesign,
  type TemplateDefinition,
} from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Check, ChevronDown, Film, Globe, Image as ImageIcon, Search, SlidersHorizontal, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FamilyTile } from '@/components/invite/family-tile';
import dynamic from 'next/dynamic';

// The preview dialog (card builder + art) loads when a design is tapped, not with the gallery.
const TemplatePreview = dynamic(() => import('@/components/invite/template-preview').then((m) => m.TemplatePreview), { ssr: false });
import { NoTemplates } from '@/components/invite/template-search';
import { designHref } from '@/lib/links';
import { Dialog } from '@/components/ui/dialog';
import { useTemplates } from '@/lib/template-hooks';
import { Select } from '@/components/ui/select';
import { SiteDesignFonts, SiteDesignPreview, SiteDesignTile, type SiteFormat } from '@/components/invite/site-design-grid';
import { isPremiumSiteDesign, occasionForSiteDesign, siteDesignsForOccasion, siteDesignText } from '@/lib/design-match';
import { useDesignVisibility } from '@/lib/offers';
import { LoadError } from '@/components/ui/load-error';
import { api } from '@/lib/api';
import { useL } from '@/lib/use-l';

/** What the visitor wants to make. Cards and cinematic designs are two catalogs; video and website share one. */
type Format = 'card' | SiteFormat;
type Look = 'all' | 'painted' | 'modern' | 'interactive';
const FORMATS = ['card', 'video', 'website'] as const;
type Sort = 'recommended' | 'popular' | 'free' | 'az';
type Family = { id: string; name: string; variants: TemplateDefinition[] };

const SORTS: Array<[Sort, string, string]> = [
  ['recommended', 'Recommended', 'सुझाए गए'],
  ['popular', 'Most popular', 'सबसे लोकप्रिय'],
  ['free', 'Free first', 'पहले मुफ़्त'],
  ['az', 'Name A–Z', 'नाम A–Z'],
];

/** Price is a facet too, so it gets counts like the others. */
const PRICE_FACET: Facet = {
  id: 'price',
  label: 'Price',
  labelHi: 'कीमत',
  display: 'chips',
  options: [
    { id: 'free', label: 'Free', labelHi: 'मुफ़्त' },
    { id: 'premium', label: 'Premium', labelHi: 'प्रीमियम' },
  ],
};

/**
 * Every card design costs the same (free to make, ₹79 for HD), so on cards the `premium` flag is a
 * look, not a price: "Signature" designs carry the hand-drawn ornament layer. Same id and URL param as
 * PRICE_FACET, so links keep working.
 */
const CARD_STYLE_FACET: Facet = {
  id: 'price',
  label: 'Detail',
  labelHi: 'सजावट',
  display: 'chips',
  options: [
    { id: 'free', label: 'Simple', labelHi: 'सादा' },
    { id: 'premium', label: 'Signature', labelHi: 'सिग्नेचर' },
  ],
};

/** One-tap shortcuts above the results: [facet, option]. Admin tags of the first custom facet join them. */
const QUICK: Array<[string, string]> = [
  ['price', 'premium'],
  ['photo', 'with'],
  ['style', 'floral'],
  ['style', 'royal'],
  ['style', 'religious'],
  ['style', 'caricature'],
  ['style', 'minimal'],
  ['mood', 'pastel'],
  ['mood', 'bright'],
  ['colour', 'red'],
  ['colour', 'gold'],
  ['colour', 'pink'],
];

const PAGE = 36;
/** Counts are per design (family), not per colourway. */
const familyKey = (t: TemplateDefinition) => t.family?.id ?? t.id;
const OCCASION_IDS = new Set<string>(EVENT_TYPES.map((e) => e.id));
const GROUP_IDS = new Set<string>(OCCASION_GROUPS.map((g) => g.id));
const pick = <T extends string>(v: string | null, options: readonly T[], fallback: T): T => (options.includes(v as T) ? (v as T) : fallback);
const toggle = (list: string[] | undefined, v: string) => (list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v]);
const withOption = (sel: FacetSelection, facet: string, option: string): FacetSelection => {
  const next = { ...sel, [facet]: toggle(sel[facet], option) };
  if (!next[facet]!.length) delete next[facet];
  return next;
};

/** Sorts design families; "recommended" keeps the API order (featured first, or search relevance). */
function sortFamilies(families: Family[], sort: Sort): Family[] {
  if (sort === 'recommended') return families;
  const uses = (f: Family) => f.variants.reduce((n, v) => n + (v.uses ?? 0), 0);
  const free = (f: Family) => (f.variants.some((v) => !v.premium) ? 0 : 1);
  const by: Record<Exclude<Sort, 'recommended'>, (a: Family, b: Family) => number> = {
    popular: (a, b) => uses(b) - uses(a),
    free: (a, b) => free(a) - free(b),
    az: (a, b) => a.name.localeCompare(b.name),
  };
  return [...families].sort(by[sort]); // stable, so ties keep the recommended order
}

/** Designs the server already fetched (always every occasion; the gallery filters on the client). */
export type InitialTemplates = { eventType: string | undefined; items: CompactTemplate[] };

/**
 * The design gallery. Occasion groups (Weddings, Wedding functions, Festivals, Trips…) and their
 * occasions sit on top; facets (price, style, mood, colour, photo, tradition and admin-made
 * groups) refine with live counts, and empty options hide themselves.
 *
 * `inApp`: rendered inside the signed-in shell (shorter top bar, wider page gutters).
 * `initial`: server-fetched designs, so the first view is server-rendered (SEO) with no loading state.
 */
export function TemplateGallery({ inApp = false, initial }: { inApp?: boolean; initial?: InitialTemplates | null } = {}) {
  const hi = useLocale() === 'hi';
  const L = useL();
  const tc = useTranslations('create');
  // Filters live in the address bar, so a search can be shared, bookmarked and restored on Back.
  const params = useSearchParams();
  const [occasion, setOccasionState] = useState<string>(() => {
    const t = params.get('type');
    return t && OCCASION_IDS.has(t) ? t : '';
  });
  const [group, setGroupState] = useState<string>(() => {
    const g = params.get('group');
    if (g && GROUP_IDS.has(g)) return g;
    return occasion ? (occasionGroupOf(occasion) ?? '') : '';
  });
  const [q, setQ] = useState(() => params.get('q') ?? '');
  const query = useDeferredValue(q);
  const [sort, setSort] = useState<Sort>(() => pick(params.get('sort'), SORTS.map((s) => s[0]), 'recommended'));
  const [previewId, setPreviewId] = useState<string | null>(() => params.get('design'));
  const [sheetOpen, setSheetOpen] = useState(false);
  const [format, setFormatState] = useState<Format>(() => pick(params.get('format'), FORMATS, 'card'));
  const [look, setLook] = useState<Look>(() => pick(params.get('look'), ['all', 'painted', 'modern', 'interactive'] as const, 'all'));
  const siteMode = format !== 'card';

  // Admin-made filter groups (collections, themes…).
  const { data: tags = [] } = useQuery({
    queryKey: ['filter-tags'],
    queryFn: () => api<{ items: FilterTagDto[] }>('/filter-tags').then((r) => r.items),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const facets = useMemo(() => [CARD_STYLE_FACET, ...buildFacets(tags).filter((f) => f.id !== 'group')], [tags]);
  const tagMap = useMemo(() => tagFacetMap(tags), [tags]);
  const [sel, setSel] = useState<FacetSelection>(() => {
    const s = selectionFromParams(params, [PRICE_FACET, ...buildFacets()]);
    // Admin facets arrive after the first render: keep their values from the link meanwhile.
    for (const [k, v] of params.entries()) if (k.startsWith('t-') && v) s[k] = v.split(',');
    delete s.group;
    return s;
  });

  const setOccasion = (o: string) => {
    setOccasionState(o);
    if (o) setGroupState(occasionGroupOf(o) ?? '');
  };
  const setGroup = (g: string) => {
    setGroupState(g);
    setOccasionState('');
  };
  // Ids differ between the catalogs, so an open preview closes when the catalog changes.
  const setFormat = (f: Format) => {
    if ((f === 'card') !== (format === 'card')) setPreviewId(null);
    if (f !== 'website' && look === 'interactive') setLook('all');
    setFormatState(f);
  };

  useEffect(() => {
    const next = new URLSearchParams();
    if (q.trim()) next.set('q', q.trim());
    if (group) next.set('group', group);
    if (occasion) next.set('type', occasion);
    for (const f of [PRICE_FACET, ...buildFacets(tags)]) if (sel[f.id]?.length) next.set(f.id, sel[f.id]!.join(','));
    for (const [k, v] of Object.entries(sel)) if (k.startsWith('t-') && v.length && !next.has(k)) next.set(k, v.join(','));
    if (sort !== 'recommended') next.set('sort', sort);
    if (format !== 'card') next.set('format', format);
    if (format !== 'card' && look !== 'all') next.set('look', look);
    if (previewId) next.set('design', previewId);
    const qs = next.toString().replaceAll('%2C', ',');
    if (qs !== window.location.search.slice(1)) window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
  }, [q, sel, group, occasion, sort, previewId, format, look, tags]);

  // Keep the picked group tab in view on narrow screens (scrolls the tab row only, never the page).
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = tabsRef.current;
    const tab = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && tab) row.scrollLeft = Math.max(0, tab.offsetLeft - row.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2);
  }, [group]);

  // `/` jumps to search (unless typing somewhere already).
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || el?.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ---------------------------------------------------------------- card catalog
  const { data, isLoading, isError, refetch } = useTemplates(undefined, initial?.items);
  const valuesOf = useMemo(
    () => (t: TemplateDefinition) => {
      const v = templateFacetValues(t, tagMap);
      return { ...v, price: [t.premium ? 'premium' : 'free'] };
    },
    [tagMap],
  );
  // Text search first (relevance order), then occasion, then facets with counts.
  const searched = useMemo(() => (data ? (query.trim() ? searchTemplates(data, { q: query }).map((h) => h.template) : data) : []), [data, query]);
  const groupFacet = useMemo(() => buildFacets().filter((f) => f.id === 'group'), []);
  const groupValues = (t: TemplateDefinition) => templateFacetValues(t, tagMap);
  /** Every facet but the occasion: feeds the group tabs and occasion chips (with their counts). */
  const broad = useMemo(() => {
    const r = applyFacets(searched, sel, facets, valuesOf);
    return { items: r.items, groups: applyFacets(r.items, {}, groupFacet, groupValues, familyKey).counts.group ?? {} };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- groupValues only depends on tagMap
  }, [searched, sel, facets, valuesOf, groupFacet, tagMap]);
  const occasionCounts = useMemo(() => {
    const seen: Record<string, Set<string>> = {};
    for (const t of broad.items) {
      if (t.eventTypes === 'all') continue; // generic designs fit every occasion: count only the made-for ones
      for (const e of t.eventTypes) (seen[e] ??= new Set()).add(familyKey(t));
    }
    return Object.fromEntries(Object.entries(seen).map(([e, set]) => [e, set.size]));
  }, [broad.items]);
  const scoped = useMemo(() => {
    let list = searched;
    if (occasion) {
      list = list.filter((t) => templateSupportsEvent(t, occasion));
      // Made-for designs before the ones that suit every occasion.
      if (!query.trim()) list = [...list.filter((t) => t.eventTypes !== 'all'), ...list.filter((t) => t.eventTypes === 'all')];
    } else if (group) {
      list = list.filter((t) => t.eventTypes !== 'all' && t.eventTypes.some((e) => occasionGroupOf(e) === group));
    }
    return applyFacets(list, sel, facets, valuesOf, familyKey);
  }, [searched, occasion, group, sel, facets, valuesOf, query]);
  const families = useMemo(() => sortFamilies(groupByFamily(scoped.items), sort), [scoped.items, sort]);
  const previewFamily = useMemo(() => (previewId ? (groupByFamily(data ?? []).find((f) => f.variants.some((v) => v.id === previewId)) ?? null) : null), [data, previewId]);

  // ---------------------------------------------------------------- video / website catalog
  const visibility = useDesignVisibility();
  const siteDesigns = useMemo(() => {
    if (!siteMode) return [];
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const price = sel.price?.length === 1 ? sel.price[0] : null;
    let list = visibleDesigns(siteDesignsForOccasion(occasion || undefined), visibility, 'picker');
    if (!occasion && group) {
      // The group's own packs first (Diwali, Holi… for Festivals), then the general art.
      const inGroup = (d: SiteDesign) => {
        const own = occasionOfPack(d.id);
        return own ? occasionGroupOf(own) === group : null;
      };
      list = [...list.filter((d) => inGroup(d) === true), ...list.filter((d) => inGroup(d) === null)];
    }
    return list.filter(
      (d) =>
        words.every((w) => siteDesignText(d).includes(w)) &&
        (!price || (price === 'premium') === isPremiumSiteDesign(d.id)) &&
        (look === 'interactive' ? Boolean(d.layout) : look === 'all' || (d.scene.style ?? 'painted') === look) &&
        // Layout designs (chat, stories…) are website-only.
        (format === 'website' || !d.layout),
    );
  }, [siteMode, occasion, group, visibility, q, sel.price, look, format]);
  const previewSite = siteMode ? getSiteDesign(previewId) : null;
  const siteHref = (d: SiteDesign) => `/create?type=${occasion || occasionForSiteDesign(d)}&site=${d.id}`;
  const hrefFor = (t: TemplateDefinition) => (occasion ? `/create?type=${occasion}&template=${t.id}` : designHref(t));

  // ---------------------------------------------------------------- batches of tiles
  const [shown, setShown] = useState(PAGE);
  const resultKey = `${format}|${occasion}|${group}|${query}|${JSON.stringify(sel)}|${sort}|${look}`;
  useEffect(() => setShown(PAGE), [resultKey]);
  const sentinel = useRef<HTMLDivElement>(null);
  const total = siteMode ? siteDesigns.length : families.length;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || shown >= total) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setShown((n) => n + PAGE), { rootMargin: '800px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [shown, total]);

  const nRefine = siteMode ? (look !== 'all' ? 1 : 0) + (sel.price?.length ? 1 : 0) : selectionSize(sel);
  const resetAll = () => {
    setSel({});
    setQ('');
    setLook('all');
  };
  const colourways = families.reduce((n, f) => n + f.variants.length, 0);
  const label = (o: { label: string; labelHi: string }) => (hi ? o.labelHi : L(o.label));
  const quick = useMemo(() => {
    const custom = facets.find((f) => f.custom);
    const pairs: Array<[string, string]> = [...(custom ? custom.options.slice(0, 3).map((o) => [custom.id, o.id] as [string, string]) : []), ...QUICK];
    return pairs.flatMap(([fid, oid]) => {
      const f = facets.find((x) => x.id === fid);
      const o = f?.options.find((x) => x.id === oid);
      return f && o ? [{ f, o }] : [];
    });
  }, [facets]);
  const groupOccasions = group ? EVENT_TYPES.filter((e) => e.group === group) : [];

  const panel = siteMode ? (
    <SitePanel price={sel.price ?? []} onPrice={(p) => setSel((s) => (p.length ? { ...s, price: p } : (({ price: _p, ...rest }) => rest)(s)))} website={format === 'website'} look={look} onLook={setLook} hi={hi} />
  ) : (
    <FacetPanel facets={facets} counts={scoped.counts} sel={sel} onChange={setSel} hi={hi} />
  );
  const formatHint = {
    card: L('Every card also makes a video and a website. Pick the card here.'),
    video: L('An animated 9:16 video for WhatsApp. The same design becomes your invitation website.'),
    website: L('Your invitation website with RSVP, map and countdown. The same design makes your video.'),
  }[format];

  return (
    <>
      {/* What to make: the card catalog, or the cinematic designs as a video or a website. */}
      <div className={inApp ? 'mt-5' : 'mt-5 sm:mt-7'}>
        <div className="grid max-w-sm grid-cols-3 gap-1 rounded-[var(--radius-control)] border border-ink/15 p-1" role="tablist" aria-label={L('What are you making?')}>
          {(
            [
              ['card', ImageIcon, L('Image card')],
              ['video', Film, L('Video')],
              ['website', Globe, L('Website')],
            ] as const
          ).map(([f, Icon, text]) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={format === f}
              onClick={() => setFormat(f)}
              className={clsx('inline-flex h-9 items-center justify-center gap-2 rounded-[var(--radius-control)] text-sm transition-colors', format === f ? 'bg-ink text-ivory' : 'text-ink-soft hover:bg-ink/[0.08] hover:text-ink')}
            >
              <Icon className="size-4" aria-hidden />
              {text}
            </button>
          ))}
        </div>
        {/* Phones: the page intro already says this; keep the designs closer to the top. */}
        <p className="mt-3 hidden max-w-2xl text-sm text-ink-soft sm:block">{formatHint}</p>
      </div>

      {/* Search */}
      <div className="mt-4 flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">{L('Search designs')}</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4.5 -translate-y-1/2 text-ink-soft" aria-hidden />
          <input
            ref={searchRef}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={siteMode ? L('Search palace, garden, night, floral…') : L('Search diwali, haldi, shaadi, ganesha, maroon, floral…')}
            className="h-11 w-full rounded-[var(--radius-control)] border border-ink/15 bg-transparent pl-11 pr-11 text-[0.95rem] text-ink outline-none transition-colors placeholder:text-ink-soft/70 hover:border-ink/30 focus-visible:border-ink"
            enterKeyHint="search"
          />
          {q ? (
            <button type="button" onClick={() => setQ('')} className="hit absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-[var(--radius-control)] text-ink-soft hover:bg-ink/[0.05] hover:text-ink" aria-label={L('Clear search')}>
              <X className="size-4" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-[var(--radius-control)] border border-ink/15 px-1.5 font-mono text-[0.6875rem] text-ink-soft sm:block" aria-hidden>
              /
            </kbd>
          )}
        </label>
        <button type="button" onClick={() => setSheetOpen(true)} className="press inline-flex h-11 shrink-0 items-center gap-2 rounded-[var(--radius-control)] border border-ink/15 px-4 text-[0.95rem] transition-colors hover:border-ink/40 lg:hidden">
          <SlidersHorizontal className="size-4.5" aria-hidden />
          {L('Filters')}
          {nRefine > 0 && <span className="grid size-5 place-items-center rounded-full bg-ink font-mono text-[0.625rem] text-ivory">{nRefine}</span>}
        </button>
      </div>

      {/* Occasion groups, then the group's occasions */}
      <nav
        className={
          inApp
            ? 'sticky top-14 z-20 -mx-4 mt-4 border-b border-ink/10 bg-ivory/90 px-4 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:px-10'
            : 'sticky top-16 z-20 -mx-6 mt-4 border-b border-ink/10 bg-ivory/90 px-6 backdrop-blur-xl lg:-mx-12 lg:px-12'
        }
        aria-label={L('Occasion')}
      >
        <div ref={tabsRef} className="-mb-px flex gap-6 overflow-x-auto pr-8 [mask-image:linear-gradient(to_right,#000_calc(100%-3rem),transparent)] [scrollbar-width:none]">
          {[{ id: '' }, ...OCCASION_GROUPS].map((g) => {
            const n = g.id ? broad.groups[g.id] : undefined;
            if (g.id && !siteMode && !isLoading && !n && group !== g.id) return null;
            return (
              <button
                key={g.id || 'all'}
                type="button"
                aria-pressed={group === g.id}
                onClick={() => setGroup(g.id)}
                className={clsx('h-11 shrink-0 whitespace-nowrap border-b-2 text-sm transition-colors', group === g.id ? 'border-ink text-ink' : 'border-transparent text-ink-soft hover:border-ink/30 hover:text-ink')}
              >
                {g.id ? tc(`grp.${g.id}`) : L('All occasions')}
                {!siteMode && n !== undefined && <span className="ml-1.5 font-mono text-[0.6875rem] text-ink-soft">{n}</span>}
              </button>
            );
          })}
        </div>
      </nav>
      {groupOccasions.length > 1 && (
        <div className="-mx-6 mt-3 flex gap-1.5 overflow-x-auto px-6 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label={L('Occasion')}>
          <Pill on={!occasion} onClick={() => setOccasion('')}>
            {L('All')}
          </Pill>
          {groupOccasions.map((e) => {
            const n = occasionCounts[e.id] ?? 0;
            if (!siteMode && !n && occasion !== e.id) return null;
            return (
              <Pill key={e.id} on={occasion === e.id} onClick={() => setOccasion(occasion === e.id ? '' : e.id)} count={siteMode ? undefined : n}>
                {tc(`occ.${e.id}`)}
              </Pill>
            );
          })}
        </div>
      )}

      {/* Quick filters: one tap for the common asks (zero-count shortcuts hide). */}
      {!siteMode && (
        <div className="-mx-6 mt-3 flex gap-1.5 overflow-x-auto px-6 [scrollbar-width:none] lg:mx-0 lg:px-0" role="group" aria-label={L('Quick filters')}>
          {quick.map(({ f, o }) => {
            const on = Boolean(sel[f.id]?.includes(o.id));
            const n = scoped.counts[f.id]?.[o.id] ?? 0;
            if (!on && !n) return null;
            return (
              <Pill key={`${f.id}-${o.id}`} on={on} onClick={() => setSel((s) => withOption(s, f.id, o.id))} count={on ? undefined : n} swatch={o.swatch}>
                {label(o)}
              </Pill>
            );
          })}
        </div>
      )}

      <div className="mt-6 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
        {/* Desktop filters */}
        <aside className="hidden lg:block" aria-label={L('Filters')}>
          <div className={clsx('sticky overflow-y-auto pb-6 [scrollbar-width:none]', inApp ? 'top-[4.5rem] max-h-[calc(100dvh-6rem)]' : 'top-[8.5rem] max-h-[calc(100dvh-10rem)]')}>
            <div className="mb-4 flex h-6 items-center justify-between">
              <p className="kicker !text-ink">{L('Filters')}</p>
              {nRefine > 0 && (
                <button type="button" onClick={resetAll} className="text-sm text-ink-soft underline-offset-4 hover:text-ink hover:underline">
                  {L('Reset')}
                </button>
              )}
            </div>
            {panel}
          </div>
        </aside>

        {/* Results */}
        <section aria-live="polite" aria-busy={isLoading}>
          <div className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-2">
            <p className="font-mono text-[0.6875rem] text-ink-soft sm:text-xs">
              {siteMode ? (
                format === 'video' ? L('{n} video designs', { n: siteDesigns.length }) : L('{n} website designs', { n: siteDesigns.length })
              ) : isLoading ? (
                L('Loading designs…')
              ) : (
                L('{n} designs · {m} colourways', { n: families.length, m: colourways })
              )}
            </p>
            <ActiveChips q={q} onClearQ={() => setQ('')} sel={siteMode ? (sel.price ? { price: sel.price } : {}) : sel} facets={facets} onChange={setSel} hi={hi} onReset={resetAll} />
            <label className={clsx('ml-auto items-center gap-2 text-sm text-ink-soft', siteMode ? 'hidden' : 'flex')}>
              <span className="hidden font-mono text-xs sm:inline">{L('Sort')}</span>
              <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 w-32 min-w-0 !rounded-[var(--radius-control)] text-sm sm:w-auto sm:min-w-40" aria-label={L('Sort designs')}>
                {SORTS.map(([id, en, h]) => (
                  <option key={id} value={id}>
                    {hi ? h : L(en)}
                  </option>
                ))}
              </Select>
            </label>
          </div>

          {siteMode ? (
            siteDesigns.length === 0 ? (
              <div className="mt-5">
                <NoTemplates hi={hi} onReset={resetAll} />
              </div>
            ) : (
              <>
                <SiteDesignFonts lazy designs={siteDesigns.slice(0, shown)} />
                <ul className="template-grid mt-5">
                  {siteDesigns.slice(0, shown).map((d) => (
                    <SiteDesignTile key={d.id} design={d} format={format} onOpen={(x) => setPreviewId(x.id)} href={siteHref} eventType={occasion || occasionOfPack(d.id) || undefined} />
                  ))}
                </ul>
              </>
            )
          ) : !data && isError ? (
            <LoadError className="mt-5" onRetry={refetch} />
          ) : isLoading ? (
            <GallerySkeleton />
          ) : families.length === 0 ? (
            <div className="mt-5">
              <NoTemplates hi={hi} onReset={resetAll} />
            </div>
          ) : (
            <ul className="template-grid mt-5">
              {families.slice(0, shown).map((f, i) => (
                <FamilyTile key={f.id} name={f.name} variants={f.variants} eager={i < 4} href={hrefFor} onOpen={(t) => setPreviewId(t.id)} meta hi={hi} />
              ))}
            </ul>
          )}
          {shown < total && <div ref={sentinel} className="h-px" aria-hidden />}
        </section>
      </div>

      {siteMode && <SiteDesignPreview design={previewSite} format={format} onFormat={setFormat} onClose={() => setPreviewId(null)} href={siteHref} eventType={occasion || occasionOfPack(previewSite?.id) || undefined} />}
      {!siteMode && previewFamily && <TemplatePreview family={previewFamily} activeId={previewId} onSelect={setPreviewId} onClose={() => setPreviewId(null)} href={hrefFor} hi={hi} />}

      {/* Mobile filters */}
      <Dialog focusField={false} open={sheetOpen} onClose={() => setSheetOpen(false)} title={L('Filters')}>
        {panel}
        <div className="sticky -bottom-6 -mx-6 mt-6 flex gap-2 border-t border-ink/10 bg-ivory px-6 py-3">
          <button type="button" onClick={resetAll} className="press h-12 flex-1 rounded-full border border-ink/15 hover:bg-ink/[0.04]">
            {L('Reset')}
          </button>
          <button type="button" onClick={() => setSheetOpen(false)} className="press h-12 flex-[2] rounded-full bg-primary font-medium text-on-primary hover:bg-primary-hover">
            {L('Show {n} designs', { n: total })}
          </button>
        </div>
      </Dialog>
    </>
  );
}

function Pill({ on, onClick, count, swatch, children }: { on: boolean; onClick: () => void; count?: number; swatch?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={clsx(
        'inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm transition-colors',
        on ? 'border-ink bg-ink text-ivory' : 'border-ink/10 text-ink hover:border-ink/40 hover:bg-ink/[0.06]',
      )}
    >
      {swatch && <span className="size-3.5 rounded-full ring-1 ring-black/10" style={{ background: swatch }} aria-hidden />}
      {children}
      {count !== undefined && <span className={clsx('font-mono text-[0.6875rem]', on ? 'text-ivory/70' : 'text-ink-soft')}>{count}</span>}
    </button>
  );
}

/** One collapsible filter group. */
function Group({ title, active, defaultOpen = true, children }: { title: string; active: number; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen || active > 0);
  return (
    <div className="border-t border-ink/10 py-4 first:border-t-0 first:pt-0">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 text-left touch:-my-3 touch:min-h-10">
        <span className="flex-1 font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-soft">{title}</span>
        {active > 0 && <span className="grid size-5 place-items-center rounded-full bg-ink font-mono text-[0.625rem] text-ivory">{active}</span>}
        <ChevronDown className={clsx('size-4 text-ink-soft transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

const LIST_LIMIT = 6;

/** Facets with live counts; options with nothing to show hide (unless ticked). */
function FacetPanel({ facets, counts, sel, onChange, hi }: { facets: Facet[]; counts: Record<string, Record<string, number>>; sel: FacetSelection; onChange: (s: FacetSelection) => void; hi: boolean }) {
  const L = useL();
  const [more, setMore] = useState<Record<string, boolean>>({});
  const tr = (o: { label: string; labelHi: string }) => (hi ? o.labelHi : L(o.label));
  return (
    <div>
      {facets.map((f, i) => {
        const picked = sel[f.id] ?? [];
        const options = f.options.filter((o) => picked.includes(o.id) || (counts[f.id]?.[o.id] ?? 0) > 0);
        if (!options.length) return null;
        const title = f.custom && !hi ? f.label : tr(f);
        const flip = (id: string) => onChange(withOption(sel, f.id, id));
        if (f.display === 'swatches')
          return (
            <Group key={f.id} title={title} active={picked.length}>
              <div className="grid grid-cols-7 gap-2">
                {options.map((o) => {
                  const on = picked.includes(o.id);
                  const text = `${tr(o)} (${counts[f.id]?.[o.id] ?? 0})`;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      title={text}
                      aria-label={text}
                      aria-pressed={on}
                      onClick={() => flip(o.id)}
                      className={clsx('relative grid aspect-square w-full place-items-center rounded-full ring-offset-2 ring-offset-ivory transition-[box-shadow,scale] hover:scale-110', on ? 'ring-2 ring-ink' : 'ring-1 ring-ink/15 hover:ring-ink/40')}
                      style={{ background: o.swatch }}
                    >
                      {on && <Check className="size-3.5 text-white mix-blend-difference" strokeWidth={3} aria-hidden />}
                    </button>
                  );
                })}
              </div>
            </Group>
          );
        if (f.display === 'list') {
          const all = more[f.id] || options.length <= LIST_LIMIT + 1;
          return (
            <Group key={f.id} title={title} active={picked.length} defaultOpen={i < 5}>
              <ul className="flex flex-col">
                {(all ? options : options.slice(0, LIST_LIMIT)).map((o) => {
                  const on = picked.includes(o.id);
                  return (
                    <li key={o.id}>
                      <label className="flex h-9 cursor-pointer items-center gap-2.5 rounded-[var(--radius-control)] px-1 text-sm hover:bg-ink/[0.04]">
                        <input type="checkbox" checked={on} onChange={() => flip(o.id)} className="size-4 accent-[var(--color-primary)]" />
                        <span className="flex-1 truncate">{f.custom ? (hi ? o.labelHi : o.label) : tr(o)}</span>
                        <span className="font-mono text-[0.6875rem] text-ink-soft">{counts[f.id]?.[o.id] ?? 0}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              {!all && (
                <button type="button" onClick={() => setMore({ ...more, [f.id]: true })} className="mt-1 px-1 text-sm text-ink-soft underline-offset-4 hover:text-ink hover:underline">
                  {L('Show all {n}', { n: options.length })}
                </button>
              )}
            </Group>
          );
        }
        return (
          <Group key={f.id} title={title} active={picked.length} defaultOpen={i < 5}>
            <div className="flex flex-wrap gap-1.5">
              {options.map((o) => (
                <Pill key={o.id} on={picked.includes(o.id)} onClick={() => flip(o.id)} count={picked.includes(o.id) ? undefined : (counts[f.id]?.[o.id] ?? 0)}>
                  {f.custom ? (hi ? o.labelHi : o.label) : tr(o)}
                </Pill>
              ))}
            </div>
          </Group>
        );
      })}
    </div>
  );
}

/** Video / website designs: price and look. */
function SitePanel({ price, onPrice, website, look, onLook, hi }: { price: string[]; onPrice: (p: string[]) => void; website: boolean; look: Look; onLook: (l: Look) => void; hi: boolean }) {
  const L = useL();
  return (
    <div>
      <Group title={L('Price')} active={price.length}>
        <div className="flex flex-wrap gap-1.5">
          {PRICE_FACET.options.map((o) => (
            <Pill key={o.id} on={price.includes(o.id)} onClick={() => onPrice(price.includes(o.id) ? [] : [o.id])}>
              {hi ? o.labelHi : L(o.label)}
            </Pill>
          ))}
        </div>
      </Group>
      <Group title={L('Look')} active={look !== 'all' ? 1 : 0}>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', L('All')],
              ['painted', L('Painted')],
              ['modern', L('Modern')],
              // Website-only layouts: chat, stories, boarding pass, newspaper…
              ['interactive', L('Interactive')],
            ] as const
          )
            .filter(([id]) => website || id !== 'interactive')
            .map(([id, text]) => (
              <Pill key={id} on={look === id} onClick={() => onLook(id)}>
                {text}
              </Pill>
            ))}
        </div>
      </Group>
    </div>
  );
}

function ActiveChips({ q, onClearQ, sel, facets, onChange, hi, onReset }: { q: string; onClearQ: () => void; sel: FacetSelection; facets: Facet[]; onChange: (s: FacetSelection) => void; hi: boolean; onReset: () => void }) {
  const L = useL();
  const chips: Array<{ key: string; label: ReactNode; text: string; remove: () => void }> = [];
  if (q.trim()) chips.push({ key: 'q', label: `“${q.trim()}”`, text: q.trim(), remove: onClearQ });
  for (const f of facets) {
    for (const id of sel[f.id] ?? []) {
      const o = f.options.find((x) => x.id === id);
      if (!o) continue;
      const text = hi ? o.labelHi : f.custom ? o.label : L(o.label);
      chips.push({
        key: `${f.id}-${id}`,
        text,
        label: (
          <>
            {o.swatch && <span className="size-3 rounded-full ring-1 ring-black/10" style={{ background: o.swatch }} aria-hidden />}
            {text}
          </>
        ),
        remove: () => onChange(withOption(sel, f.id, id)),
      });
    }
  }
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={c.remove}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-ink/15 pl-3 pr-2 font-mono text-xs text-ink transition-colors hover:border-ink/40"
          aria-label={`${L('Remove')} ${c.text}`}
        >
          {c.label}
          <X className="size-3.5 text-ink-soft" aria-hidden />
        </button>
      ))}
      {chips.length > 1 && (
        <button type="button" onClick={onReset} className="ml-1 text-sm text-ink-soft underline-offset-4 hover:text-ink hover:underline">
          {L('Clear all')}
        </button>
      )}
    </div>
  );
}
