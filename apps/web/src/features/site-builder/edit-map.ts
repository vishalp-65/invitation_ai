import { newSection, SITE_EDIT_KEY, type SiteDoc, type SiteEdit, type SiteSection } from '@cardai/shared';

/**
 * Where canvas edits land in the document. Typed words go into the section's own fields when
 * it has one (heading, welcome note, people, story, FAQ…), so the side panel and the AI keep
 * seeing them; words that come from the invitation details (names, headline, date) are kept
 * as page-only text in `doc.edits`. Layout photo slots keep their crop in `custom.photos`.
 */

/** Values that mean "as designed": stored edits drop them. */
const NEUTRAL: Partial<Record<keyof SiteEdit, unknown>> = {
  x: 0, y: 0, s: 1, r: 0, z: 0, o: 1, zoom: 1, filter: 'none', hidden: false, flip: false,
  br: 1, ct: 1, sa: 1, bl: 0, cT: 0, cR: 0, cB: 0, cL: 0, shape: 'design', bw: 0, ova: 0,
};

function clean(e: SiteEdit): SiteEdit {
  const out: SiteEdit = {};
  for (const [k, v] of Object.entries(e) as Array<[keyof SiteEdit, unknown]>) {
    if (v === undefined || v === null || v === '' || NEUTRAL[k] === v) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

/** Merge `patch` into the element's edit; `undefined` fields are cleared. */
export function patchEdit(doc: SiteDoc, key: string, patch: Partial<SiteEdit>): void {
  if (!SITE_EDIT_KEY.test(key)) return;
  let rest: Partial<SiteEdit> = patch;
  if (key.startsWith('_kp.')) {
    const { fx, fy, zoom, ...other } = patch;
    if ('fx' in patch || 'fy' in patch || 'zoom' in patch) {
      doc.custom ??= { text: {}, photos: {}, fonts: {} };
      const slot = key.slice(4);
      const cur = doc.custom.photos[slot] ?? { fx: 50, fy: 50, zoom: 1 };
      doc.custom.photos[slot] = {
        ...cur,
        ...('fx' in patch ? { fx: fx ?? 50 } : {}),
        ...('fy' in patch ? { fy: fy ?? 50 } : {}),
        ...('zoom' in patch ? { zoom: zoom ?? 1 } : {}),
      };
    }
    rest = other;
  }
  doc.edits ??= {};
  const next = clean({ ...doc.edits[key], ...rest });
  if (Object.keys(next).length) doc.edits[key] = next;
  else delete doc.edits[key];
}

/** Back to the design's own look (keeps typed words and a swapped photo). */
export function resetEdit(doc: SiteDoc, key: string): void {
  const { text, asset } = doc.edits?.[key] ?? {};
  if (doc.edits) delete doc.edits[key];
  if (text || asset) patchEdit(doc, key, { text, asset });
  if (key.startsWith('_kp.')) {
    const p = doc.custom?.photos?.[key.slice(4)];
    if (p) Object.assign(p, { fx: 50, fy: 50, zoom: 1 });
  }
}

const LIMIT = { title: 80, body: 1200, custom: 1500, name: 60, role: 60, bio: 400, ctitle: 80, cdate: 40, ctext: 500, q: 160, a: 600, own: 1500 } as const;
const cut = (v: string, n: number) => v.slice(0, n);

function partOf(key: string): { sid: string; part: string } {
  const i = key.indexOf('.');
  return i < 0 ? { sid: key, part: '' } : { sid: key.slice(0, i), part: key.slice(i + 1) };
}

/** People of a couple section, filled from the invitation's names the first time they are edited. */
function people(s: Extract<SiteSection, { type: 'couple' }>, names: string[]) {
  if (!s.people.length) s.people = names.map((name) => ({ name, role: '', bio: '', photoAssetId: undefined }));
  return s.people;
}

/** Saves words typed on the canvas. */
export function writeText(doc: SiteDoc, key: string, text: string, names: string[]): void {
  const { sid, part } = partOf(key);
  if (sid === '_kit') {
    doc.custom ??= { text: {}, photos: {}, fonts: {} };
    if (text) doc.custom.text[part] = cut(text, 400);
    else delete doc.custom.text[part];
    return;
  }
  const s = doc.sections.find((x) => x.id === sid);
  if (s) {
    if (part === 'h') {
      s.title = cut(text, LIMIT.title) || undefined;
      return;
    }
    if ((s.type === 'welcome' || s.type === 'custom') && part === 'body') {
      s.body = cut(text, s.type === 'custom' ? LIMIT.custom : LIMIT.body);
      return;
    }
    if (s.type === 'couple') {
      const m = /^p(\d+)\.(name|role|bio)$/.exec(part);
      const p = m ? people(s, names)[Number(m[1])] : undefined;
      if (m && p) {
        const f = m[2] as 'name' | 'role' | 'bio';
        if (f === 'name' && !text) return;
        p[f] = cut(text, LIMIT[f]);
        return;
      }
    }
    if (s.type === 'story') {
      const m = /^c(\d+)\.(title|date|text)$/.exec(part);
      const ch = m ? s.chapters[Number(m[1])] : undefined;
      if (m && ch) {
        const f = m[2] as 'title' | 'date' | 'text';
        if (f === 'title' && !text) return;
        ch[f] = cut(text, f === 'title' ? LIMIT.ctitle : f === 'date' ? LIMIT.cdate : LIMIT.ctext);
        return;
      }
    }
    if (s.type === 'faq') {
      const m = /^([qa])(\d+)$/.exec(part);
      const item = m ? s.items[Number(m[2])] : undefined;
      if (m && item) {
        if (m[1] === 'q' && !text) return;
        item[m[1] as 'q' | 'a'] = cut(text, m[1] === 'q' ? LIMIT.q : LIMIT.a);
        return;
      }
    }
  }
  // Text from the invitation details: page-only words.
  patchEdit(doc, key, { text: cut(text, LIMIT.own) || undefined });
}

/** True when the words have a page-only override (so "Use invitation text" can clear it). */
export function hasOwnText(doc: SiteDoc, key: string): boolean {
  return Boolean(doc.edits?.[key]?.text);
}

/** The photo field behind a canvas photo, when the host can swap it from here. */
export function photoSlot(doc: SiteDoc, key: string, names: string[]): { value: string | undefined; set: (d: SiteDoc, id: string | undefined) => void } {
  if (key.startsWith('_kp.')) {
    const slot = key.slice(4);
    return {
      value: doc.custom?.photos?.[slot]?.assetId,
      set: (d, id) => {
        d.custom ??= { text: {}, photos: {}, fonts: {} };
        const cur = d.custom.photos[slot] ?? { fx: 50, fy: 50, zoom: 1 };
        d.custom.photos[slot] = { ...cur, assetId: id };
      },
    };
  }
  const { sid, part } = partOf(key);
  const s = doc.sections.find((x) => x.id === sid);
  // Any other photo (cover, design frames…): swapped on the website only.
  const pageOnly = { value: doc.edits?.[key]?.asset, set: (d: SiteDoc, id: string | undefined) => patchEdit(d, key, { asset: id }) };
  if (!s) return pageOnly;
  const find = (d: SiteDoc) => d.sections.find((x) => x.id === sid);
  if (s.type === 'custom' && part === 'photo') {
    return { value: s.photoAssetId, set: (d, id) => void ((find(d) as typeof s).photoAssetId = id) };
  }
  let m = /^p(\d+)\.photo$/.exec(part);
  if (s.type === 'couple' && m) {
    const i = Number(m[1]);
    return {
      value: s.people[i]?.photoAssetId,
      set: (d, id) => {
        const p = people(find(d) as typeof s, names)[i];
        if (p) p.photoAssetId = id;
      },
    };
  }
  m = /^c(\d+)\.photo$/.exec(part);
  if (s.type === 'story' && m) {
    const i = Number(m[1]);
    return {
      value: s.chapters[i]?.photoAssetId,
      set: (d, id) => {
        const ch = (find(d) as typeof s).chapters[i];
        if (ch) ch.photoAssetId = id;
      },
    };
  }
  return pageOnly;
}

// ---------------- sections ----------------

export function moveSection(doc: SiteDoc, from: number, to: number): void {
  if (from === to || from < 0 || to < 0 || from >= doc.sections.length || to >= doc.sections.length) return;
  const [s] = doc.sections.splice(from, 1);
  doc.sections.splice(to, 0, s!);
}

/** A copy right below the original, with its on-page edits. Returns the new id. */
export function duplicateSection(doc: SiteDoc, id: string): string | null {
  const i = doc.sections.findIndex((s) => s.id === id);
  const s = doc.sections[i];
  if (!s || s.type === 'hero' || doc.sections.length >= 30) return null;
  const nid = newSection(s.type, doc.sections.map((x) => x.id)).id;
  doc.sections.splice(i + 1, 0, { ...structuredClone(s), id: nid });
  for (const [k, v] of Object.entries(doc.edits ?? {})) {
    if (k.startsWith(`${id}.`)) doc.edits[`${nid}${k.slice(id.length)}`] = structuredClone(v);
  }
  return nid;
}

export function deleteSection(doc: SiteDoc, id: string): void {
  doc.sections = doc.sections.filter((s) => s.id !== id);
  for (const k of Object.keys(doc.edits ?? {})) if (k.startsWith(`${id}.`)) delete doc.edits[k];
}

/** How many elements on the page were moved / restyled. */
export function editCount(doc: SiteDoc): number {
  // Typed words and swapped photos are content, not layout: "Reset layout" keeps them.
  return Object.values(doc.edits ?? {}).filter((e) => Object.keys(e).some((k) => k !== 'text' && k !== 'asset')).length;
}

/** Clears every move / size / colour change (typed words stay). */
export function resetLayout(doc: SiteDoc): void {
  for (const k of Object.keys(doc.edits ?? {})) resetEdit(doc, k);
}
