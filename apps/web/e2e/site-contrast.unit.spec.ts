import { SITE_DESIGNS, type SiteDoc, type Theme } from '@cardai/shared';
import { expect, test } from '@playwright/test';
import { bandVars, contrast, siteVars } from '../src/features/site/theme';

const FONTS = { display: 'a', body: 'b' };

for (const dark of [false, true]) {
  test(`every website design stays readable${dark ? ' as a dark page' : ''}`, () => {
    const faint: string[] = [];
    for (const d of SITE_DESIGNS) {
      const page = siteVars({} as Theme, { dark } as SiteDoc['look'], FONTS, d) as Record<string, string>;
      const check = (what: string, ink: string, bg: string, min: number) => {
        const c = contrast(ink, bg);
        if (c < min - 0.01) faint.push(`${d.id} ${what} ${c.toFixed(1)}`);
      };
      check('error on card', page['--inv-error']!, page['--inv-surface']!, 4.5);
      check('accent on card', page['--inv-card-primary']!, page['--inv-surface']!, 3);
      d.bands.forEach((b, i) => {
        const v = bandVars(b, { primary: d.palette.primary, surface: d.palette.surface, dark }, i) as Record<string, string>;
        const bg = v['--inv-bg']!;
        check(`text ${i}`, v['--inv-text']!, bg, 4.5);
        check(`quiet text ${i}`, v['--inv-muted']!, bg, 4.5);
        check(`error ${i}`, v['--inv-error-page']!, bg, 4.5);
        check(`heading ${i}`, v['--inv-primary']!, bg, dark ? 4.5 : 3);
        check(`button ${i}`, v['--inv-on-primary']!, v['--inv-primary']!, 4);
        check(`accent on card ${i}`, v['--inv-card-primary']!, page['--inv-surface']!, 3);
        check(`card button ${i}`, v['--inv-card-on-primary']!, v['--inv-card-primary']!, 4);
        if (dark) expect(contrast(bg, '#FFFFFF'), `${d.id} section ${i} is dark`).toBeGreaterThan(7);
      });
    }
    expect(faint).toEqual([]);
  });
}
