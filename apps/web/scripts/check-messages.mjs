// Fails when a client component on a public page reads translations that page does not send
// (see src/i18n/client-messages.ts). Run: npm run check:messages -w @cardai/web (part of lint).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const src = resolve(root, 'src');
const site = join(src, 'app', '(site)');

const text = new Map();
const read = (f) => text.get(f) ?? (text.set(f, readFileSync(f, 'utf8')), text.get(f));
const list = (name) => {
  const body = read(join(src, 'i18n', 'client-messages.ts')).match(new RegExp(`export const ${name} = \\[([^\\]]*)\\]`))?.[1];
  if (body === undefined) throw new Error(`${name} not found in client-messages.ts`);
  return [...body.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]);
};
const shell = new Set(list('SITE_NAMESPACES'));
const uiKeys = new Set(list('SITE_UI_KEYS'));
const gallery = new Set([...shell, ...list('GALLERY_NAMESPACES')]);

function resolveImport(from, spec) {
  const base = spec.startsWith('@/') ? join(src, spec.slice(2)) : spec.startsWith('.') ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  return ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((e) => base + e).find((p) => /\.tsx?$/.test(p) && existsSync(p) && statSync(p).isFile()) ?? null;
}
const imports = (f) => [...read(f).matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].map((m) => resolveImport(f, m[1])).filter(Boolean);
function reach(start) {
  const seen = new Set();
  const queue = [...start];
  while (queue.length) {
    const f = queue.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    queue.push(...imports(f));
  }
  return seen;
}
const isClient = (f) => /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/.*\n\s*)*['"]use client['"]/.test(read(f));

const entries = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/^(page|layout|not-found|error|loading|template)\.tsx$/.test(name)) entries.push(p);
  }
})(site);

const problems = new Set();
for (const entry of entries) {
  const files = reach([entry]);
  const wraps = [...files].some((f) => /galleryMessages\(/.test(read(f)) && !f.endsWith('client-messages.ts'));
  const sent = wraps ? gallery : shell;
  for (const f of reach([...files].filter(isClient))) {
    if (f.endsWith('use-l.ts')) continue;
    const where = `${relative(src, entry)} > ${relative(src, f)}`.replaceAll('\\', '/');
    for (const m of read(f).matchAll(/useTranslations\(\s*(?:['"]([\w-]+)[^'"]*['"])?\s*\)/g)) {
      if (!m[1]) problems.add(`${where}: useTranslations() without a namespace`);
      else if (!sent.has(m[1])) problems.add(`${where}: '${m[1]}' is not sent`);
    }
    if (!/useL\(\)/.test(read(f)) || sent.has('ui')) continue;
    for (const m of read(f).matchAll(/\bL\(\s*(?:(['"])((?:(?!\1)[^\\]|\\.)*)\1)?/g)) {
      const key = m[2]?.replaceAll('.', '․');
      if (!key || !uiKeys.has(key)) problems.add(`${where}: L(${m[2] ? `'${m[2]}'` : '…'}) is not in SITE_UI_KEYS`);
    }
  }
}
if (problems.size) {
  console.error(`Public pages read translations they do not send (src/i18n/client-messages.ts):\n${[...problems].map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.warn(`check:messages: ${entries.length} public pages and layouts, all translations sent.`);
