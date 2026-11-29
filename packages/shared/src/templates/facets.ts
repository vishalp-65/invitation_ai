import { COMMUNITIES, EVENT_TYPES, OCCASION_GROUPS } from '../constants/event-types.js';
import { COLOR_FILTERS, STYLE_FILTERS, templateMeta } from './search.js';
import type { TemplateDefinition } from './types.js';

/**
 * Faceted filters for the design gallery. Facets are data: the built-in ones come from the
 * vocabularies (occasion groups, styles, colours, traditions), and admins add their own groups of
 * tags (collections, themes…) without a release. Every facet is OR within itself and AND across
 * facets; counts are "what you'd get if you also ticked this", so empty options can be hidden.
 */

export interface FacetOption {
  id: string;
  label: string;
  labelHi: string;
  /** Colour facets: the chip's swatch. */
  swatch?: string;
}

export interface Facet {
  /** Also the address-bar key (`?mood=pastel,dark`). */
  id: string;
  label: string;
  labelHi: string;
  display: 'chips' | 'swatches' | 'list';
  options: FacetOption[];
  /** Admin-defined (from filter tags). */
  custom?: boolean;
}

/** An admin-managed tag: assigned to design families or template ids, grouped into a facet. */
export interface FilterTag {
  id: string;
  label: string;
  labelHi?: string | null;
  /** Facet heading it is listed under, e.g. "Collection", "Theme". */
  facet: string;
  /** Extra search words (SEO / Hinglish), e.g. ["deepavali", "diya"]. */
  keywords: string[];
  /** Design family ids or template ids it applies to. */
  targets: string[];
  sortOrder: number;
}

/** Public shape of a tag (targets are resolved into each template's `adminTags`). */
export type FilterTagDto = Omit<FilterTag, 'targets'>;

export type FacetSelection = Record<string, string[]>;

const MOODS = ['pastel', 'bright', 'dark'] as const;
const isMood = (s: string) => (MOODS as readonly string[]).includes(s);
/** Matches every option of a facet (generic designs, designs for every tradition). */
const ANY = '*';

const COMMUNITY_LABELS: Record<string, [string, string]> = {
  'hindu-north': ['North Indian', 'उत्तर भारतीय'],
  'hindu-south': ['South Indian', 'दक्षिण भारतीय'],
  marwari: ['Marwari / Rajasthani', 'मारवाड़ी'],
  gujarati: ['Gujarati', 'गुजराती'],
  marathi: ['Marathi', 'मराठी'],
  bengali: ['Bengali', 'बंगाली'],
  punjabi: ['Punjabi', 'पंजाबी'],
  sikh: ['Sikh', 'सिख'],
  muslim: ['Muslim', 'मुस्लिम'],
  christian: ['Christian', 'ईसाई'],
  jain: ['Jain', 'जैन'],
  buddhist: ['Buddhist', 'बौद्ध'],
  modern: ['Modern', 'मॉडर्न'],
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'tags';

/** Facet id of an admin facet heading ("Collection" → "t-collection"). */
export const customFacetId = (heading: string) => `t-${slug(heading)}`;

/** Built-in facets, then one per admin facet heading (in tag sort order). */
export function buildFacets(tags: readonly FilterTagDto[] = []): Facet[] {
  const builtIn: Facet[] = [
    { id: 'group', label: 'Occasion type', labelHi: 'अवसर का प्रकार', display: 'list', options: OCCASION_GROUPS.map((g) => ({ id: g.id, label: g.label, labelHi: g.labelHi })) },
    { id: 'style', label: 'Style', labelHi: 'शैली', display: 'chips', options: STYLE_FILTERS.filter((s) => !isMood(s.id) && s.id !== 'photo').map(({ id, label, labelHi }) => ({ id, label, labelHi })) },
    { id: 'mood', label: 'Mood', labelHi: 'मूड', display: 'chips', options: STYLE_FILTERS.filter((s) => isMood(s.id)).map(({ id, label, labelHi }) => ({ id, label, labelHi })) },
    { id: 'colour', label: 'Colour', labelHi: 'रंग', display: 'swatches', options: COLOR_FILTERS.map(({ id, label, labelHi, swatch }) => ({ id, label, labelHi, swatch })) },
    {
      id: 'photo',
      label: 'Photo',
      labelHi: 'फ़ोटो',
      display: 'chips',
      options: [
        { id: 'with', label: 'With your photo', labelHi: 'फ़ोटो वाला' },
        { id: 'without', label: 'No photo needed', labelHi: 'बिना फ़ोटो' },
      ],
    },
    { id: 'tradition', label: 'Tradition', labelHi: 'परंपरा', display: 'list', options: COMMUNITIES.map((c) => ({ id: c, label: COMMUNITY_LABELS[c]?.[0] ?? c, labelHi: COMMUNITY_LABELS[c]?.[1] ?? c })) },
  ];
  const custom = new Map<string, Facet>();
  for (const t of [...tags].sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label))) {
    const id = customFacetId(t.facet);
    const f = custom.get(id) ?? { id, label: t.facet, labelHi: t.facet, display: 'chips' as const, options: [], custom: true };
    f.options.push({ id: t.id, label: t.label, labelHi: t.labelHi || t.label });
    custom.set(id, f);
  }
  return [...builtIn, ...custom.values()];
}

const GROUP_OF = new Map<string, string>(EVENT_TYPES.map((e) => [e.id, e.group]));
/** Occasion group of an occasion id. */
export const occasionGroupOf = (eventType: string): string | undefined => GROUP_OF.get(eventType);

type Values = Record<string, string[]>;
const NO_TAGS: ReadonlyMap<string, string> = new Map();
/** Per tag map (one per tag list), then per template: values are worked out once. */
const valueCache = new WeakMap<ReadonlyMap<string, string>, WeakMap<TemplateDefinition, Values>>();

/** tag id → its facet id, for `templateFacetValues`. */
export function tagFacetMap(tags: readonly FilterTagDto[]): ReadonlyMap<string, string> {
  return new Map(tags.map((t) => [t.id, customFacetId(t.facet)]));
}

/** Which option(s) of every facet a template has. `tagFacet` maps an admin tag id to its facet id. */
export function templateFacetValues(t: TemplateDefinition, tagFacet: ReadonlyMap<string, string> = NO_TAGS): Values {
  let cache = valueCache.get(tagFacet);
  if (!cache) valueCache.set(tagFacet, (cache = new WeakMap()));
  const hit = cache.get(t);
  if (hit) return hit;
  const { styles, colors } = templateMeta(t);
  const v: Values = {
    group: t.eventTypes === 'all' ? [ANY] : [...new Set((t.eventTypes as string[]).map((e) => GROUP_OF.get(e)).filter((g): g is string => Boolean(g)))],
    style: styles.filter((s) => !isMood(s) && s !== 'photo'),
    mood: styles.filter(isMood),
    colour: colors,
    photo: [styles.includes('photo') ? 'with' : 'without'],
    tradition: t.communities.length ? [...t.communities] : [ANY],
  };
  for (const id of t.adminTags ?? []) {
    const f = tagFacet.get(id);
    if (f) (v[f] ??= []).push(id);
  }
  cache.set(t, v);
  return v;
}

/** Facet ids that `values` fails for this selection (selected options are OR'd). */
function failing(values: Values, sel: FacetSelection, ids: string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const want = sel[id];
    if (!want?.length) continue;
    const have = values[id] ?? [];
    if (!have.includes(ANY) && !want.some((w) => have.includes(w))) out.push(id);
  }
  return out;
}

export interface FacetResult<T> {
  items: T[];
  /** facet id → option id → how many items that option would show (with the other facets applied). */
  counts: Record<string, Record<string, number>>;
}

/**
 * Applies the selection and counts every option in one pass: an item that fails no facet counts
 * for all its options; one that fails exactly one facet still counts for that facet's options
 * (ticking one of them would bring it in).
 */
export function applyFacets<T>(
  list: readonly T[],
  sel: FacetSelection,
  facets: readonly Facet[],
  valuesOf: (x: T) => Values,
  /** Count distinct keys instead of items (e.g. design families, not colourways). */
  keyOf?: (x: T) => string,
): FacetResult<T> {
  const ids = facets.map((f) => f.id);
  const counts: Record<string, Record<string, number>> = Object.fromEntries(ids.map((id) => [id, {}]));
  const seen = new Map<string, Set<string>>();
  const items: T[] = [];
  let key = '';
  const bump = (facet: string, option: string) => {
    if (keyOf) {
      const k = `${facet}|${option}`;
      let set = seen.get(k);
      if (!set) seen.set(k, (set = new Set()));
      if (set.has(key)) return;
      set.add(key);
    }
    const c = counts[facet]!;
    c[option] = (c[option] ?? 0) + 1;
  };
  const add = (facet: string, values: Values) => {
    const have = values[facet] ?? [];
    if (have.includes(ANY)) {
      for (const o of facets.find((f) => f.id === facet)!.options) bump(facet, o.id);
    } else for (const o of have) bump(facet, o);
  };
  for (const x of list) {
    const values = valuesOf(x);
    if (keyOf) key = keyOf(x);
    const fails = failing(values, sel, ids);
    if (fails.length === 0) {
      items.push(x);
      for (const id of ids) add(id, values);
    } else if (fails.length === 1) add(fails[0]!, values);
  }
  return { items, counts };
}

/** Reads a selection from the address bar (unknown facets and options are dropped). */
export function selectionFromParams(params: { get(key: string): string | null }, facets: readonly Facet[]): FacetSelection {
  const sel: FacetSelection = {};
  for (const f of facets) {
    const raw = params.get(f.id);
    if (!raw) continue;
    const valid = new Set(f.options.map((o) => o.id));
    const picked = raw.split(',').filter((x) => valid.has(x));
    if (picked.length) sel[f.id] = picked;
  }
  // Older links: ?style=pastel (moods were styles) and ?colour= stay as they were.
  const legacy = params.get('style')?.split(',').filter(isMood);
  if (legacy?.length) sel.mood = [...new Set([...(sel.mood ?? []), ...legacy])];
  return sel;
}

/** Number of ticked options across the selection. */
export const selectionSize = (sel: FacetSelection) => Object.values(sel).reduce((n, v) => n + v.length, 0);
