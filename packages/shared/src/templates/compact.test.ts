import { describe, expect, it } from 'vitest';
import { BUILTIN_TEMPLATES } from './catalog.js';
import { compactTemplates, hydrateTemplates, isTemplateRef } from './compact.js';
import type { TemplateDefinition } from './types.js';

const byId = new Map(BUILTIN_TEMPLATES.map((t) => [t.id, t]));
const catalog: TemplateDefinition = { ...BUILTIN_TEMPLATES[0]!, id: 'cat-1', source: 'catalog' };

describe('compact template lists', () => {
  it('round-trips built-ins as references with their runtime fields', () => {
    const live = [
      { ...BUILTIN_TEMPLATES[0]!, premium: true, featured: true, uses: 12, adminTags: ['trending'], tags: [...BUILTIN_TEMPLATES[0]!.tags, 'trending now'] },
      { ...BUILTIN_TEMPLATES[1]!, uses: 0 },
      catalog,
    ];
    const compact = compactTemplates(live, (id) => byId.get(id));
    expect(compact.map(isTemplateRef)).toEqual([true, true, false]);
    expect(JSON.stringify(compact).length).toBeLessThan(JSON.stringify(live).length / 2);

    const { items, missing } = hydrateTemplates(JSON.parse(JSON.stringify(compact)), (id) => byId.get(id));
    expect(missing).toEqual([]);
    expect(items.map((t) => t.id)).toEqual(live.map((t) => t.id));
    expect(items[0]).toMatchObject({ premium: true, featured: true, uses: 12, adminTags: ['trending'], tags: live[0]!.tags, theme: BUILTIN_TEMPLATES[0]!.theme });
    expect(items[1]).toMatchObject({ featured: false, uses: 0 });
    expect('tags' in compact[1]!).toBe(false);
    expect(items[2]).toEqual(catalog);
  });

  it('reports references the bundle does not know', () => {
    const { items, missing } = hydrateTemplates([{ ref: 'not-in-bundle', premium: false }], (id) => byId.get(id));
    expect(items).toEqual([]);
    expect(missing).toEqual(['not-in-bundle']);
  });
});
