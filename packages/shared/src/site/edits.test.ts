import { describe, expect, it } from 'vitest';
import { siteEditClip, siteEditFilter, siteEditsCss } from './edits.js';
import { siteDocSchema } from './schema.js';

describe('on-page edits stylesheet', () => {
  it('moves the text, the marked frame of a keyed <img>, else the <img> itself', () => {
    const css = siteEditsCss({ 'hero.name0': { x: 10, y: -4, s: 1.2, r: 5 } });
    expect(css).toContain(
      ':is([data-e="hero.name0"]:not(img),:not([data-ef])>img[data-e="hero.name0"],[data-ef]:has(>img[data-e="hero.name0"])){translate:10px -4px;scale:1.2;rotate:5deg}',
    );
  });

  it('keeps :has() inside a forgiving :is() so browsers without it still apply the edits', () => {
    const css = siteEditsCss({ 'a.photo': { x: 4, shape: 'circle', z: 2, hidden: true } });
    // Each top-level selector (split on commas outside parentheses) that uses :has() must do so inside :is().
    const topLevel = (sel: string) => {
      const parts: string[] = [];
      let depth = 0;
      let cur = '';
      for (const ch of sel) {
        if (ch === '(') depth++;
        if (ch === ')') depth--;
        if (ch === ',' && depth === 0) {
          parts.push(cur);
          cur = '';
        } else cur += ch;
      }
      return [...parts, cur];
    };
    const rules = css.split('}').filter((r) => r.includes(':has('));
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      for (const part of topLevel(rule.slice(0, rule.indexOf('{')))) {
        if (!part.includes(':has(')) continue;
        expect(part.indexOf(':is(')).toBeGreaterThan(-1);
        expect(part.indexOf(':is(')).toBeLessThan(part.indexOf(':has('));
      }
    }
  });

  it('flips a bare layout image without losing its size, and tints only framed photos', () => {
    const css = siteEditsCss({ '_kp.cover': { flip: true, s: 1.5, ov: '#112233', ova: 0.5 } });
    expect(css).toContain(':not([data-ef])>img[data-e="_kp.cover"]{scale:-1.5 1.5}');
    expect(css).toContain(':is([data-ek="photo"][data-e="_kp.cover"]:not(img),[data-ef]:has(>img[data-e="_kp.cover"])){background-color:#112233!important}');
    expect(css).not.toContain('img[data-e="_kp.cover"]{opacity');
  });

  it('clamps values and skips anything that could break out of a rule', () => {
    const css = siteEditsCss({
      'a.b': { x: 99999, s: 50, color: 'red;}body{display:none', font: 'x";}*{', ova: 0.5, ov: '#000000' },
      'bad key"]{': { x: 1 },
    });
    expect(css).toContain('translate:1500px 0px');
    expect(css).toContain('scale:4');
    expect(css).not.toContain('display:none;');
    expect(css).not.toContain('red;');
    expect(css).not.toContain('bad key');
    expect(css).not.toContain('font-family');
  });

  it('builds crop, shape and photo adjustments', () => {
    expect(siteEditClip({ cT: 10, cL: 5, shape: 'rounded' })).toBe('inset(10% 0% 0% 5% round 18px)');
    expect(siteEditClip({})).toBe('');
    expect(siteEditFilter({ filter: 'bw', br: 1.2, bl: 2 })).toBe('grayscale(1) contrast(1.08) brightness(1.2) blur(2px)');
    const css = siteEditsCss({ 'c.photo': { zoom: 2, fx: 30, flip: true, shape: 'circle', hidden: true } });
    expect(css).toContain('transform:scale(2)!important');
    expect(css).toContain('scale:-1 1');
    expect(css).toContain('border-radius:50%!important');
    expect(css).toContain('.inv-root:not(.inv-editing)');
  });

  it('is accepted by the document schema', () => {
    const doc = siteDocSchema.parse({
      sections: [{ id: 'hero', type: 'hero' }],
      edits: { 'hero.photo': { cT: 10, shape: 'arch', ov: '#112233', ova: 0.4, ovk: 'fade', br: 1.1, z: 3, flip: true } },
    });
    expect(doc.edits['hero.photo']?.shape).toBe('arch');
    expect(siteDocSchema.safeParse({ sections: [{ id: 'hero', type: 'hero' }], edits: { 'hero.photo': { cT: 80 } } }).success).toBe(false);
  });
});
