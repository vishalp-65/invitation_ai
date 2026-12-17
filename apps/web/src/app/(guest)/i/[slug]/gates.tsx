'use client';

import type { LockedSiteDto } from '@cardai/shared';
import { Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { guestError, postJson } from '@/features/site/utils';
import { siteT, type SiteWords } from '@/features/site/words';

/** Password / guests-only gate for private websites (Site Royale). */
export function LockedSite({ slug, site, words }: { slug: string; site: LockedSiteDto; words?: SiteWords | null }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const t = siteT(site.language, words);

  async function unlock(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    let key: string;
    try {
      ({ key } = await postJson<{ key: string }>(`/api/public/events/${slug}/unlock`, { password }));
    } catch (err) {
      // Only a refusal means the password is wrong; too many tries or a fault on our side says so.
      const { status } = err as { status?: number };
      setError(status === 400 || status === 401 || status === 403 ? t('That password is not right', 'पासवर्ड सही नहीं है') : guestError(err, t));
      return;
    } finally {
      setBusy(false);
    }
    // For the whole site: guests arrive on /i/<slug>, a short /s/<code> link or the family's own /<name>.
    document.cookie = `inv_k_${slug}=${key}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`;
    router.refresh();
  }

  return (
    <main id="main" lang={site.language} className="grid min-h-svh place-items-center bg-[#083b52] px-6 py-16 text-center text-white">
      <div className="w-full max-w-sm">
        {site.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={site.coverUrl} alt="" className="mx-auto mb-8 h-56 rounded-xl object-cover opacity-90" />
        )}
        <Lock className="mx-auto size-8 text-[#F2A900]" aria-hidden />
        <h1 className="mt-4 text-3xl">{site.title}</h1>
        {site.locked === 'guests' ? (
          <p className="mt-3 text-white/80">
            {t('This invitation is for invited guests only. Please open the personal link the family sent you.', 'यह निमंत्रण केवल आमंत्रित मेहमानों के लिए है। कृपया परिवार द्वारा भेजा गया अपना निजी लिंक खोलें।')}
          </p>
        ) : (
          <form onSubmit={unlock} className="mt-6 flex flex-col gap-3">
            <label htmlFor="pw" className="text-white/80">
              {t('Enter the password the family shared with you', 'परिवार द्वारा दिया गया पासवर्ड लिखें')}
            </label>
            <input
              id="pw"
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 rounded-xl border-2 border-white/30 bg-white/10 px-4 text-lg text-white focus:border-white focus:outline-none"
            />
            {error && (
              <p role="alert" className="text-[#FFB4A8]">
                {error}
              </p>
            )}
            <button type="submit" disabled={busy} className="h-12 rounded-lg bg-[#F2A900] font-semibold text-[#083b52] disabled:opacity-60">
              {t('Open invitation', 'निमंत्रण खोलें')}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

/** The celebration is over and the website's time is up. */
export function ExpiredSite({ language, words }: { language: string; words?: SiteWords | null }) {
  const t = siteT(language, words);
  return (
    <main id="main" lang={language} dir={language === 'ur' ? 'rtl' : undefined} className="grid min-h-svh place-items-center bg-[#FBF6EC] px-6 text-center text-[#083b52]">
      <div className="max-w-sm">
        <h1 className="text-3xl">{t('This invitation is no longer online', 'यह निमंत्रण अब ऑनलाइन नहीं है')}</h1>
        <p className="mt-3 text-[#083b52]/75">{t('The celebration has passed. Thank you for being part of it.', 'समारोह संपन्न हो चुका है। इसमें शामिल होने के लिए धन्यवाद।')}</p>
        <a href="/" className="mt-6 inline-block font-semibold underline underline-offset-4">
          {t('Make your own invitation', 'अपना निमंत्रण बनाएँ')}
        </a>
      </div>
    </main>
  );
}
