import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { guestError } from '../src/features/site/utils';
import { siteT } from '../src/features/site/words';

const DIR = fileURLToPath(new URL('../src/features/site/words', import.meta.url));
const files = readdirSync(DIR).filter((f) => f.endsWith('.json'));
const words = Object.fromEntries(files.map((f) => [f.slice(0, 2), JSON.parse(readFileSync(join(DIR, f), 'utf8')) as Record<string, string>]));
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

test('every language has the same guest page texts, with the same {holes}', () => {
  expect(files).toHaveLength(10);
  const keys = Object.keys(words.ta!).sort();
  for (const [lang, w] of Object.entries(words)) {
    expect(Object.keys(w).sort(), lang).toEqual(keys);
    for (const k of keys) expect(holes(w[k]!), `${lang}: ${k}`).toEqual(holes(k));
  }
});

test('every translated text is still used on the guest page', () => {
  const read = (dir: string): string =>
    readdirSync(dir, { withFileTypes: true })
      .map((e) => (e.isDirectory() ? (e.name === 'words' ? '' : read(join(dir, e.name))) : /\.tsx?$/.test(e.name) ? readFileSync(join(dir, e.name), 'utf8') : ''))
      .join('\n');
  const source = read(join(DIR, '..')) + read(join(DIR, '../../../app/(guest)'));
  for (const k of Object.keys(words.ta!)) expect(source.includes(`'${k}'`) || source.includes(`"${k}"`), k).toBe(true);
});

test('falls back to Hindi for Marathi and English for the rest', () => {
  expect(siteT('ta', words.ta)('Thank you, {name}!', '', { name: 'Asha' })).toBe('நன்றி, Asha!');
  expect(siteT('mr', words.mr)('Boarding pass', 'बोर्डिंग पास')).toBe('बोर्डिंग पास');
  expect(siteT('ta', words.ta)('Boarding pass', 'बोर्डिंग पास')).toBe('Boarding pass');
});

test('refusals from the API reach the guest in their language, and match its wording', () => {
  const utils = readFileSync(join(DIR, '../utils.ts'), 'utf8');
  const asked = [...utils.matchAll(/case '(.+)':/g)].map((m) => m[1]!);
  expect(asked.length).toBeGreaterThan(10);
  const read = (p: string) => readFileSync(join(DIR, '../../../../../..', p), 'utf8');
  const api = [
    'apps/api/src/modules/sites/sites.service.ts',
    'apps/api/src/modules/sites/sites.controller.ts',
    'apps/api/src/common/guards.ts',
    'apps/api/src/common/all-exceptions.filter.ts',
    'packages/shared/src/schemas/common.ts',
  ].map(read);
  // The web app's own fallback, when a reply has no message.
  const own = new Set(['Something went wrong']);
  const t = siteT('ta', words.ta);
  for (const message of asked) {
    if (!own.has(message)) expect(api.some((s) => s.includes(message)), message).toBe(true);
    expect(guestError(new Error(message), t), message).toMatch(/[஀-௿]/);
  }
  expect(guestError(new Error('A new message'), t)).toBe('A new message');
});

test('the shared guest sections have no untranslated text', () => {
  // Themed layouts (boarding pass, movie…) are left out: their joke labels stay English / Hindi.
  for (const f of ['extras', 'interactive', 'rsvp-form', 'sections', 'design-sections', 'site-renderer', 'utils', '../../app/(guest)/i/[slug]/gates']) {
    const source = readFileSync(join(DIR, '..', `${f}.tsx`.replace('utils.tsx', 'utils.ts')), 'utf8');
    for (const [, single, double] of source.matchAll(/\bt\(\s*(?:'([^']+)'|"([^"]+)")\s*,/g)) {
      const key = (single ?? double)!;
      expect(words.ta![key], `${f}: ${key}`).toBeTruthy();
    }
  }
});
