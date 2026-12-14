import { describe, expect, it } from 'vitest';
import { blankDesign, BACKGROUND_PRESETS } from './blank.js';
import { applyDesignOps, diffDesign } from './ops.js';
import { designPaidUses, paidAllowance, retag, touchedKeys, elementPaidKeys } from './paid.js';
import { designDocSchema, type DesignDoc, type DesignElement, type TextElement } from './schema.js';

const text = (id: string, o: Partial<TextElement> = {}): DesignElement => ({
  id,
  type: 'text',
  x: 100,
  y: 100,
  w: 600,
  h: 120,
  rot: 0,
  opacity: 1,
  text: 'Hello',
  font: 'Cinzel',
  size: 64,
  weight: 400,
  italic: false,
  color: '#222222',
  align: 'center',
  lh: 1.2,
  ls: 0,
  upper: false,
  effect: 'none',
  fit: false,
  ...o,
});
const photo = (id: string, src: string): DesignElement => ({ id, type: 'image', x: 0, y: 0, w: 300, h: 300, rot: 0, opacity: 1, src, mask: 'rect', borderW: 0 });

function withEls(doc: DesignDoc, els: DesignElement[]): DesignDoc {
  return { ...doc, pages: [{ ...doc.pages[0]!, elements: els }, ...doc.pages.slice(1)] };
}

describe('design ops', () => {
  it('round-trips edits, adds, deletes, reorders and page changes', () => {
    const a = withEls(blankDesign('square'), [text('t1'), text('t2')]);
    const b: DesignDoc = {
      ...a,
      size: 'portrait',
      pages: [
        { ...a.pages[0]!, bg: { ...a.pages[0]!.bg, color: '#000000' }, elements: [text('t3'), { ...a.pages[0]!.elements[1]!, x: 5 } as DesignElement] },
        { id: 'p2', bg: a.pages[0]!.bg, elements: [text('t4')], pro: ['page'] },
      ],
    };
    const ops = diffDesign(a, b);
    expect(applyDesignOps(a, ops)).toEqual(b);
    expect(designDocSchema.parse(applyDesignOps(a, ops))).toBeTruthy();
  });

  it('sends nothing for unchanged documents and skips untouched layers', () => {
    const a = withEls(blankDesign(), [text('t1'), text('t2')]);
    expect(diffDesign(a, a)).toEqual([]);
    const b = { ...a, pages: [{ ...a.pages[0]!, elements: [a.pages[0]!.elements[0]!, { ...a.pages[0]!.elements[1]!, y: 9 } as DesignElement] }] };
    const ops = diffDesign(a, b);
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ op: 'put', el: { id: 't2' } });
  });

  it('can remove a page and move pages', () => {
    const a: DesignDoc = { ...blankDesign(), pages: [blankDesign().pages[0]!, { id: 'p2', bg: blankDesign().pages[0]!.bg, elements: [text('x')] }] };
    const b: DesignDoc = { ...a, pages: [a.pages[1]!] };
    expect(applyDesignOps(a, diffDesign(a, b))).toEqual(b);
  });
});

describe('paid uses', () => {
  it('a plain blank design is free', () => {
    expect(designPaidUses(withEls(blankDesign(), [text('t1')])).paid).toBe(false);
  });

  it('blank designs are judged on content', () => {
    const s = designPaidUses(withEls(blankDesign(), [text('t1', { font: 'Corinthia', effect: 'glow' })]));
    expect(s.keys).toEqual(['font', 'effect']);
  });

  it('template designs only count what the user added', () => {
    const tpl: DesignDoc = { ...withEls(blankDesign(), [text('t1', { effect: 'glow' })]), templateId: 'royal-1' };
    expect(designPaidUses(tpl).paid).toBe(false);
    const tagged = withEls(tpl, [text('t1', { effect: 'glow', font: 'Corinthia', pro: ['font'] })]);
    expect(designPaidUses(tagged).keys).toEqual(['font']);
    // A tag whose content went back to free doesn't count.
    expect(designPaidUses(withEls(tpl, [text('t1', { pro: ['font'] })])).paid).toBe(false);
  });

  it('the first two own photos are free', () => {
    const two = withEls(blankDesign(), [photo('a', 'https://cdn.x/1.jpg'), photo('b', 'https://cdn.x/2.jpg')]);
    expect(designPaidUses(two).paid).toBe(false);
    const three = withEls(two, [...two.pages[0]!.elements, photo('c', 'https://cdn.x/3.jpg')]);
    expect(designPaidUses(three).keys).toEqual(['photo']);
    // Library art is not an own photo.
    expect(elementPaidKeys(photo('d', '/art/paper-cream.webp'))).toEqual([]);
    // A photo hosted elsewhere under an /art/ path is still an own photo.
    expect(elementPaidKeys(photo('e', 'https://elsewhere.example/art/paper-cream.webp'))).toEqual(['photo']);
  });

  it('a third page is paid', () => {
    const d = blankDesign();
    const three: DesignDoc = { ...d, pages: [d.pages[0]!, { ...d.pages[0]!, id: 'p2' }, { ...d.pages[0]!, id: 'p3' }] };
    expect(designPaidUses(three).keys).toEqual(['page']);
  });

  it('retags only what a change touched', () => {
    expect(retag(['font'], ['font', 'effect'], touchedKeys({ effect: 'glow' }))).toEqual(['font', 'effect']);
    expect(retag(['font', 'effect'], [], touchedKeys({ font: 'Cinzel' }))).toEqual(['effect']);
    expect(retag(undefined, [], 'all')).toBeUndefined();
  });

  it('presets with art or gradients are premium, plain ones free', () => {
    expect(BACKGROUND_PRESETS.find((p) => p.id === 'ivory')?.premium).toBe(false);
    expect(BACKGROUND_PRESETS.find((p) => p.id === 'paper-cream')?.premium).toBe(false);
    expect(BACKGROUND_PRESETS.find((p) => p.id === 'maroon-velvet')?.premium).toBe(true);
    expect(BACKGROUND_PRESETS.find((p) => p.id === 'sunset')?.premium).toBe(true);
  });
});

describe('server paid check (allowance from the template)', () => {
  const tpl = (els: DesignElement[], pages = 1): DesignDoc => {
    const one = withEls({ ...blankDesign('story'), templateId: 'tpl-x' }, els);
    return { ...one, pages: Array.from({ length: pages }, (_, i) => ({ ...one.pages[0]!, id: `p${i + 1}` })) };
  };

  it("ignores the client's pro tags: what the template uses is free, the rest counts", () => {
    const allowance = paidAllowance([tpl([text('t1', { font: 'Corinthia', effect: 'glow' })])]);
    // Same font and glow as the template: free, even on a new layer.
    const same = tpl([text('t1', { font: 'Corinthia', effect: 'glow' }), text('t9', { font: 'Corinthia', effect: 'glow' })]);
    expect(designPaidUses(same, allowance).paid).toBe(false);
    // A premium font the template doesn't use counts, with or without a tag on it.
    const forged = tpl([text('t1', { font: 'Mea Culpa', effect: 'glow' })]);
    expect(designPaidUses(forged, allowance).keys).toEqual(['font']);
    expect(designPaidUses(forged).paid).toBe(false); // the tag-based editor view had no tag to go on
  });

  it('judges all content when there is no template (blank or unknown id)', () => {
    const doc = tpl([text('t1', { effect: 'shadow' })]);
    expect(designPaidUses(doc, null).keys).toEqual(['effect']);
  });

  it("allows the template's own page count, and counts own photos past the free two", () => {
    const allowance = paidAllowance([tpl([], 3)]);
    expect(designPaidUses(tpl([], 3), allowance).paid).toBe(false);
    expect(designPaidUses(tpl([], 4), allowance).keys).toEqual(['page']);
    const photos = tpl([photo('a', 'https://cdn.example/1.jpg'), photo('b', 'https://cdn.example/2.jpg'), photo('c', 'https://cdn.example/3.jpg')]);
    expect(designPaidUses(photos, allowance).keys).toEqual(['photo']);
  });
});

describe('templatePaidAllowance', () => {
  it('never flags a built-in template, untouched, as premium', async () => {
    const { BUILTIN_TEMPLATES, eventContentSchema, eventSettingsSchema, buildDesign, designDataFrom, templatePaidAllowance } = await import('../index.js');
    const ev = {
      content: eventContentSchema.parse({ primaryNames: ['Asha', 'Rohan'] }),
      functions: [{ name: 'Wedding', startsAt: '2026-12-11T20:00:00+05:30', venueName: 'Rambagh Palace' }],
      language: 'hi' as const,
      type: 'wedding',
      community: null,
      settings: eventSettingsSchema.parse({}),
    };
    for (const t of BUILTIN_TEMPLATES.slice(0, 12)) {
      const data = designDataFrom({ content: ev.content, functions: ev.functions, language: ev.language, eventType: ev.type });
      const doc = buildDesign({ template: t, data, language: ev.language, eventType: ev.type });
      expect(designPaidUses(doc, templatePaidAllowance(t, ev)).paid, t.id).toBe(false);
    }
  });
});
