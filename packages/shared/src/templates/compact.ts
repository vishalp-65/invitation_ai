import type { TemplateDefinition } from './types.js';

/**
 * Compact template lists (`GET /templates?compact=1`). The web bundle already ships every
 * built-in design, so the API sends a built-in only as a reference plus the fields that change at
 * runtime (admin overrides, usage, admin tags), roughly a tenth of the full JSON. Catalogue and
 * marketplace templates still go out in full.
 */
export interface TemplateRef {
  ref: string;
  premium: boolean;
  featured?: boolean;
  uses?: number;
  adminTags?: string[];
  /** Only when they differ from the bundled definition's tags. */
  tags?: string[];
}

export type CompactTemplate = TemplateDefinition | TemplateRef;

export const isTemplateRef = (t: CompactTemplate): t is TemplateRef => 'ref' in t;

/**
 * Server side: built-ins (found by `builtin`) become references. Their `tags` go along only when
 * they differ from the bundled ones (admin filter-tag labels and keywords merged in for search).
 */
export function compactTemplates(items: readonly TemplateDefinition[], builtin: (id: string) => TemplateDefinition | undefined): CompactTemplate[] {
  return items.map((t) => {
    const base = builtin(t.id);
    if (!base) return t;
    const r: TemplateRef = { ref: t.id, premium: t.premium };
    if (t.featured) r.featured = true;
    if (t.uses) r.uses = t.uses;
    if (t.adminTags?.length) r.adminTags = t.adminTags;
    if (t.tags.length !== base.tags.length || t.tags.some((x, i) => x !== base.tags[i])) r.tags = t.tags;
    return r;
  });
}

/**
 * Client side: references are filled in from the bundled catalogue. A reference this bundle doesn't
 * know (an API deployed ahead of the web app) is returned in `missing` and left out of `items`.
 */
export function hydrateTemplates(
  items: readonly CompactTemplate[],
  builtin: (id: string) => TemplateDefinition | undefined,
): { items: TemplateDefinition[]; missing: string[] } {
  const out: TemplateDefinition[] = [];
  const missing: string[] = [];
  for (const t of items) {
    if (!isTemplateRef(t)) {
      out.push(t);
      continue;
    }
    const base = builtin(t.ref);
    if (!base) {
      missing.push(t.ref);
      continue;
    }
    out.push({ ...base, premium: t.premium, featured: t.featured ?? false, uses: t.uses ?? 0, ...(t.adminTags ? { adminTags: t.adminTags } : {}), ...(t.tags ? { tags: t.tags } : {}) });
  }
  return { items: out, missing };
}
