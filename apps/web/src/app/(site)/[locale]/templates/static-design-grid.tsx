import { ALL_BUILTIN_TEMPLATES, BUILTIN_TEMPLATES, groupByFamily, hydrateTemplates, type CompactTemplate } from '@cardai/shared';
import Image from 'next/image';
import Link from 'next/link';
import { designHref } from '@/lib/links';

const BUILTIN_BY_ID = new Map(ALL_BUILTIN_TEMPLATES.map((t) => [t.id, t]));

/**
 * The gallery's Suspense fallback, rendered on the server. The interactive gallery reads
 * `useSearchParams`, so on this prebuilt page Next.js sends only the fallback in the HTML: a
 * skeleton there meant crawlers saw no designs at all. This plain grid (cover, name, link) looks
 * like the gallery and is replaced by it once the page runs in the browser.
 */
export function StaticDesignGrid({ items, hidden }: { items: CompactTemplate[] | null; hidden: readonly string[] }) {
  const off = new Set(hidden);
  const templates = (items ? hydrateTemplates(items, (id) => BUILTIN_BY_ID.get(id)).items : BUILTIN_TEMPLATES).filter((t) => !off.has(t.id));
  const families = groupByFamily(templates);
  return (
    <ul className="template-grid mt-5" aria-label="Invitation designs">
      {families.map((f, i) => {
        const t = f.variants[0]!;
        // Marketplace and document designs have no pre-rendered cover; their name stands in.
        const cover = t.source !== 'marketplace' && !t.doc;
        return (
          <li key={f.id}>
            <Link href={designHref(t)} className="group block">
              <div className="template-card bg-ink/[0.04]">
                {cover ? (
                  <Image src={`/showcase/${t.id}.jpg`} alt={`${f.name} invitation design`} width={432} height={768} sizes="(max-width: 640px) 46vw, 200px" loading={i < 4 ? 'eager' : undefined} className="aspect-[9/16] w-full object-cover" />
                ) : (
                  <div className="grid aspect-[9/16] w-full place-items-center bg-mist p-2 text-center text-xs text-ink-soft">{f.name}</div>
                )}
              </div>
              <span className="mt-2.5 block truncate text-sm">{f.name}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
