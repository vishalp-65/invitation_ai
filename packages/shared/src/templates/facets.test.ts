import { describe, expect, it } from 'vitest';
import { BUILTIN_TEMPLATES } from './catalog.js';
import { applyFacets, buildFacets, customFacetId, selectionFromParams, tagFacetMap, templateFacetValues } from './facets.js';
import { searchTemplates } from './search.js';
import type { TemplateDefinition } from './types.js';

const live = BUILTIN_TEMPLATES.filter((t) => !t.retired);
const facets = buildFacets();
const values = (t: TemplateDefinition) => templateFacetValues(t);

describe('facets', () => {
  it('filters by occasion group and counts the other groups', () => {
    const { items, counts } = applyFacets(live, { group: ['festivals'] }, facets, values);
    expect(items.length).toBeGreaterThan(20);
    expect(items.every((t) => t.eventTypes === 'all' || values(t).group!.includes('festivals'))).toBe(true);
    // Counts for the group facet ignore its own selection: other groups still show what they hold.
    expect(counts.group!.weddings).toBeGreaterThan(counts.group!.festivals! / 4);
    expect(counts.group!.trips).toBeGreaterThan(0);
  });

  it('ANDs across facets and ORs within one', () => {
    const one = applyFacets(live, { mood: ['dark'] }, facets, values).items.length;
    const two = applyFacets(live, { mood: ['dark', 'pastel'] }, facets, values).items.length;
    const both = applyFacets(live, { mood: ['dark'], group: ['festivals'] }, facets, values).items.length;
    expect(two).toBeGreaterThan(one);
    expect(both).toBeLessThan(one);
    // The count shown next to an option is what ticking it gives.
    const base = applyFacets(live, { group: ['festivals'] }, facets, values);
    expect(base.counts.mood!.dark).toBe(both);
  });

  it('adds admin facets from tags', () => {
    const tags = [{ id: 'trending', label: 'Trending', facet: 'Collection', keywords: [], sortOrder: 0 }];
    const all = buildFacets(tags);
    const fid = customFacetId('Collection');
    expect(all.find((f) => f.id === fid)?.options.map((o) => o.id)).toEqual(['trending']);
    const tagged = live.slice(0, 3).map((t) => ({ ...t, adminTags: ['trending'] }));
    const map = tagFacetMap(tags);
    const r = applyFacets([...tagged, ...live.slice(3, 10)], { [fid]: ['trending'] }, all, (t) => templateFacetValues(t, map));
    expect(r.items).toHaveLength(3);
  });

  it('reads the address bar, keeping old ?style=pastel links', () => {
    const p = new URLSearchParams('group=festivals,bogus&style=floral,pastel&colour=red');
    expect(selectionFromParams(p, facets)).toEqual({ group: ['festivals'], style: ['floral'], colour: ['red'], mood: ['pastel'] });
  });

  it('finds the new occasions by their everyday names', () => {
    for (const q of ['deepavali', 'rakhi', 'xmas', 'naya saal', 'bhai dooj', 'garba', 'mehandi', 'ring cermony', 'vacation', 'होली']) {
      expect(searchTemplates(live, { q }).length, q).toBeGreaterThan(0);
    }
  });
});

describe('facet counts per family', () => {
  it('counts design families, not colourways, when keyed', () => {
    const byItem = applyFacets(live, {}, facets, values).counts.group!.festivals!;
    const byFamily = applyFacets(live, {}, facets, values, (t) => t.family?.id ?? t.id).counts.group!.festivals!;
    expect(byFamily).toBeLessThan(byItem);
    expect(byFamily).toBe(new Set(live.filter((t) => values(t).group!.includes('festivals')).map((t) => t.family?.id ?? t.id)).size);
  });
});
