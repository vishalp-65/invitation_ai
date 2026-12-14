/**
 * Small, batched changes to a design (editor sync). The editor keeps the last document the
 * server accepted and, every few seconds, sends only what changed since then:
 *
 * - `meta`: document fields (size, templateId);
 * - `pages`: the page order (ids), sent when pages were added, removed or moved;
 * - `page`: a page's background, its element order and its tags (only fields that changed);
 * - `put`: a whole layer that is new or changed (layers are small);
 * - `del`: a removed layer.
 *
 * The editor's store never mutates: unchanged pages and layers keep their object identity, so
 * the diff skips them by reference and costs next to nothing even on every keystroke.
 *
 * Zod-free (the op schema is in schemas/events.ts).
 */
import type { DesignDoc, DesignElement, DesignPage, PageBackground } from './schema.js';

export type DesignOp =
  | { op: 'meta'; size?: DesignDoc['size'] | null; templateId?: string }
  | { op: 'pages'; ids: string[] }
  | { op: 'page'; id: string; bg?: PageBackground; order?: string[]; pro?: DesignPage['pro'] | null }
  | { op: 'put'; page: string; el: DesignElement }
  | { op: 'del'; page: string; id: string };

/** What changed from `base` to `next`, as ops (empty when nothing did). */
export function diffDesign(base: DesignDoc, next: DesignDoc): DesignOp[] {
  if (base === next) return [];
  const ops: DesignOp[] = [];
  if (base.size !== next.size || base.templateId !== next.templateId) {
    ops.push({ op: 'meta', ...(base.size !== next.size ? { size: next.size ?? null } : {}), ...(base.templateId !== next.templateId ? { templateId: next.templateId } : {}) });
  }
  const baseIds = base.pages.map((p) => p.id);
  const nextIds = next.pages.map((p) => p.id);
  if (baseIds.join('\u0000') !== nextIds.join('\u0000')) ops.push({ op: 'pages', ids: nextIds });
  const before = new Map(base.pages.map((p) => [p.id, p]));
  for (const page of next.pages) {
    const old = before.get(page.id);
    if (old === page) continue;
    const oldEls = new Map((old?.elements ?? []).map((e) => [e.id, e]));
    const pageOp: Extract<DesignOp, { op: 'page' }> = { op: 'page', id: page.id };
    if (!old || !sameJson(old.bg, page.bg)) pageOp.bg = page.bg;
    if (!old || !sameJson(old.pro, page.pro)) pageOp.pro = page.pro ?? null;
    const order = page.elements.map((e) => e.id);
    if (!old || old.elements.map((e) => e.id).join('\u0000') !== order.join('\u0000')) pageOp.order = order;
    if (pageOp.bg || pageOp.order || 'pro' in pageOp) ops.push(pageOp);
    for (const el of page.elements) {
      const prev = oldEls.get(el.id);
      if (prev !== el && (!prev || !sameJson(prev, el))) ops.push({ op: 'put', page: page.id, el });
    }
    if (old) {
      const live = new Set(order);
      for (const e of old.elements) if (!live.has(e.id)) ops.push({ op: 'del', page: page.id, id: e.id });
    }
  }
  return ops;
}

/**
 * Applies ops to a document and returns the new one (the input is not changed). Throws
 * `DesignOpError` when an op refers to something missing; the caller then asks for the whole
 * document instead.
 */
export function applyDesignOps(doc: DesignDoc, ops: readonly DesignOp[]): DesignDoc {
  let size = doc.size;
  let templateId = doc.templateId;
  const pages = new Map<string, DesignPage>(doc.pages.map((p) => [p.id, { ...p, elements: [...p.elements] }]));
  let order = doc.pages.map((p) => p.id);
  const pendingOrder = new Map<string, string[]>();
  const pageOf = (id: string) => {
    let p = pages.get(id);
    if (!p) {
      // A page op for a page this batch adds: start it empty; its `page` op brings the rest.
      p = { id, bg: { color: '#FFFFFF', gradient: 'none', pattern: 'none', patternOpacity: 0.16 }, elements: [] };
      pages.set(id, p);
    }
    return p;
  };
  for (const op of ops) {
    switch (op.op) {
      case 'meta':
        if ('size' in op) size = op.size ?? undefined;
        if (op.templateId !== undefined) templateId = op.templateId;
        break;
      case 'pages':
        order = [...op.ids];
        break;
      case 'page': {
        const p = pageOf(op.id);
        if (op.bg) p.bg = op.bg;
        if ('pro' in op) p.pro = op.pro ?? undefined;
        if (op.order) {
          const byId = new Map(p.elements.map((e) => [e.id, e]));
          const missing = op.order.filter((id) => !byId.has(id));
          // Layers named in the order but not here yet arrive as `put`s later in the batch.
          p.elements = op.order.map((id) => byId.get(id)).filter((e): e is DesignElement => Boolean(e));
          if (missing.length) pendingOrder.set(p.id, op.order);
        }
        break;
      }
      case 'put': {
        const p = pageOf(op.page);
        const i = p.elements.findIndex((e) => e.id === op.el.id);
        if (i >= 0) p.elements[i] = op.el;
        else p.elements.push(op.el);
        break;
      }
      case 'del': {
        const p = pages.get(op.page);
        if (p) p.elements = p.elements.filter((e) => e.id !== op.id);
        break;
      }
    }
  }
  // Re-apply orders that named layers added later in the same batch.
  for (const [id, ord] of pendingOrder) {
    const p = pages.get(id);
    if (!p) continue;
    const rank = new Map(ord.map((x, i) => [x, i]));
    p.elements.sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9));
  }
  const outPages = order.map((id) => pages.get(id));
  if (outPages.some((p) => !p)) throw new DesignOpError('A page in the new order is missing');
  const out: DesignDoc = { ...doc, templateId, pages: outPages as DesignPage[] };
  if (size) out.size = size;
  else delete out.size;
  return out;
}

export class DesignOpError extends Error {}

function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  return JSON.stringify(a) === JSON.stringify(b);
}
