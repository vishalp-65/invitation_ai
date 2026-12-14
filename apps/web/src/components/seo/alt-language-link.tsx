import Link from 'next/link';
import { hasHindi, localePath, type SiteLocale } from '@/i18n/site';

/**
 * A visible link to the same page in the other site language (hreflang alone is invisible to
 * readers, and a crawlable link helps Google find and pair the two versions). Renders nothing
 * when the page exists in one language only.
 */
export function AltLanguageLink({ path, locale, className = '' }: { path: string; locale: SiteLocale; className?: string }) {
  if (!hasHindi(path)) return null;
  const toHi = locale !== 'hi';
  return (
    <Link
      href={localePath(path, toHi ? 'hi' : 'en')}
      hrefLang={toHi ? 'hi' : 'en'}
      lang={toHi ? 'hi' : 'en'}
      className={`tap-pad font-mono text-xs text-ink-soft underline decoration-ink/20 underline-offset-4 hover:text-ink hover:decoration-ink ${className}`}
    >
      {toHi ? 'हिन्दी में पढ़ें' : 'Read in English'}
    </Link>
  );
}
