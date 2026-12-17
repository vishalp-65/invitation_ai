'use client';

import {
  ALL_BUILTIN_TEMPLATES,
  BUILTIN_TEMPLATES,
  hydrateTemplates,
  isTemplateRef,
  templateSupportsEvent,
  type CompactTemplate,
  type EventTypeId,
  type TemplateDefinition,
} from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { qk } from './hooks';

/*
 * Template lookups live apart from `hooks.ts` on purpose: they need the whole built-in design
 * catalogue, and `hooks.ts` (useMe, useLogout…) is imported by the site header on every page.
 * Only screens that actually pick or render a template load this module.
 */

/**
 * Every template this browser has seen from the API (incl. admin-published ones that aren't in
 * the built-in list), so synchronous lookups like the create wizard's preview can find them.
 */
const seen = new Map<string, TemplateDefinition>();
/** Retired built-ins included: invitations made with them must keep rendering. */
const BUILTIN_BY_ID = new Map(ALL_BUILTIN_TEMPLATES.map((t) => [t.id, t]));

export function findTemplate(id: string | null | undefined): TemplateDefinition | undefined {
  return id ? (BUILTIN_BY_ID.get(id) ?? seen.get(id)) : undefined;
}

function remember(items: TemplateDefinition[]) {
  for (const t of items) if (!BUILTIN_BY_ID.has(t.id)) seen.set(t.id, t);
  return items;
}

/** One template by id, including hidden ones (invitations made with them keep working). */
export function useTemplate(id: string | undefined) {
  return useQuery({
    queryKey: ['template', id],
    queryFn: async () => remember([await api<TemplateDefinition>(`/templates/${id}`)])[0]!,
    enabled: Boolean(id),
    initialData: () => findTemplate(id),
    staleTime: 10 * 60_000,
  });
}

/**
 * Fills compact references in from the bundled catalogue. References this bundle doesn't know (the
 * API was deployed ahead of the web app) are fetched one by one when there are a few, else the
 * full list is fetched instead.
 */
async function hydrate(items: CompactTemplate[], fullPath: string): Promise<TemplateDefinition[]> {
  const { items: out, missing } = hydrateTemplates(items, (id) => BUILTIN_BY_ID.get(id));
  if (!missing.length) return out;
  if (missing.length > 8) return (await api<{ items: TemplateDefinition[] }>(fullPath)).items;
  const extra = await Promise.all(missing.map((id) => api<TemplateDefinition>(`/templates/${encodeURIComponent(id)}`).catch(() => null)));
  const found = new Map(extra.filter((t): t is TemplateDefinition => Boolean(t)).map((t) => [t.id, t]));
  // Keep the API's order (featured first).
  const order = new Map(items.map((t, i) => [isTemplateRef(t) ? t.ref : t.id, i]));
  return [...out, ...found.values()].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

/** Server-rendered compact list → full definitions (synchronous: unknown references are dropped). */
export function hydrateInitial(items: CompactTemplate[]): TemplateDefinition[] {
  return hydrateTemplates(items, (id) => BUILTIN_BY_ID.get(id)).items;
}

/**
 * Templates for an occasion (all when unset). `initial` is a server-rendered first page, so the
 * gallery's designs are in the HTML for crawlers and no-JS visitors instead of a loading state.
 * Lists travel compact (built-ins as references, ~10× smaller; `initial` may be compact too) and
 * the browser keeps them with an ETag, so a repeat visit revalidates without downloading again.
 */
type TemplatePage = { items: TemplateDefinition[]; offline?: boolean };

export function useTemplates(eventType?: string, initial?: CompactTemplate[]) {
  return useQuery({
    queryKey: qk.templates(eventType),
    queryFn: async (): Promise<TemplatePage> => {
      const full = `/templates${eventType ? `?eventType=${eventType}` : ''}`;
      try {
        const r = await api<{ items: CompactTemplate[] }>(`${full}${eventType ? '&' : '?'}compact=1`);
        const items = remember(await hydrate(r.items, full));
        return { items };
      } catch {
        // API unreachable: the built-in designs still work (pictures are static files), so show
        // those instead of an empty "No designs match", and ask again on the next visit.
        return { items: BUILTIN_TEMPLATES.filter((t) => !eventType || templateSupportsEvent(t, eventType as EventTypeId)), offline: true };
      }
    },
    initialData: initial ? (): TemplatePage => ({ items: remember(hydrateInitial(initial)) }) : undefined,
    staleTime: (q) => (q.state.data?.offline ? 0 : 10 * 60_000),
    select: (d) => d.items,
  });
}
