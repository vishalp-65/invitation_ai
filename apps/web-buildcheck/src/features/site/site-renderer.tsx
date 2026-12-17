'use client';

import { getLanguage, getSiteDesign, RTL_LANGUAGES, siteEditFonts, siteMusicUrl, type LanguageCode, type PublicSiteDto, type SiteDoc } from '@cardai/shared';
import { EditsProvider } from './edits';
import { Ambient, Divider } from '@cardai/templates/scenes';
import { CalendarHeart, Check, Languages, MapPin, Music2, Pause, Share2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { preconnect } from 'react-dom';
import { copyText } from '@/lib/copy-text';
import { BrandBar, BrandFooter, CappedNote } from './brand';
import { safeHref, SiteProvider } from './context';
import { EntryPass, SaveTheDateRibbon } from './interactive';
import { MotionContext, Petals, useEffectiveMotion } from './motion';
import { MusicProvider } from './music';
import { Opening } from './opening';
import { BandArt } from './photo-look';
import { LiveBar } from './extras';
import { SectionView } from './sections';
import { LAYOUT_COVERS } from './layouts/covers';
import dynamic from 'next/dynamic';

// Layout designs (stories, premiere, chat, scrapbook) load only on pages that use one.
const LayoutView = dynamic(() => import('./layouts').then((m) => m.LayoutView));
import { loadSiteWords, siteT, type SiteWords } from './words';
import { bandVars, googleFontsHref, siteVars } from './theme';
import './scenes.css';
import './site.css';

/**
 * The invitation website. Same component for the public page and the builder preview
 * (`preview`), so what the host designs is exactly what guests get.
 */
export function SiteRenderer({
  data,
  doc: docOverride,
  guestToken,
  accessKey,
  preview = false,
  replayKey = 0,
  liveNow,
  editing = false,
  words: sentWords,
}: {
  data: PublicSiteDto;
  doc?: SiteDoc;
  guestToken?: string;
  accessKey?: string;
  preview?: boolean;
  replayKey?: number;
  /** Builder / QA: pretend it is this moment, to preview wedding-day mode. */
  liveNow?: number;
  /** Builder canvas: hidden elements show faded so they can be picked again. */
  editing?: boolean;
  /** The page's own text in the invitation's language, sent by the server; other languages load when shown. */
  words?: SiteWords | null;
}) {
  const doc = docOverride ?? data.site;
  const [useAlt, setUseAlt] = useState(false);
  const alt = doc.alt;
  const language = useAlt && alt ? alt.language : data.event.language;
  const content = useAlt && alt ? alt.content : data.event.content;
  const lang = getLanguage(language);
  const [allWords, setAllWords] = useState<Record<string, SiteWords | null>>(() => (sentWords ? { [data.event.language]: sentWords } : {}));
  const words = allWords[language];
  useEffect(() => {
    if (words !== undefined) return;
    let on = true;
    void loadSiteWords(language)
      .then((w) => on && setAllWords((all) => ({ ...all, [language]: w })))
      .catch(() => undefined); // the page still reads in English
    return () => {
      on = false;
    };
  }, [language, words]);
  const t = siteT(language, words);
  const level = useEffectiveMotion(doc.motion.level);
  // Builder preview shows the page straight away; the opening plays when the host taps Replay.
  const openingKind = preview && replayKey === 0 ? 'none' : doc.opening.kind;
  const [started, setStarted] = useState(openingKind === 'none');
  const [playing, setPlaying] = useState(false);
  // Autoplay was blocked: show a "Tap for music" hint until the song starts.
  const [needsTap, setNeedsTap] = useState(false);
  // The song URL that failed to load: its button hides, and a different song (builder) gets a fresh try.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const design = getSiteDesign(doc.design);
  const latin = lang.script === 'Latn';
  const musicUrl = siteMusicUrl({
    uploaded: doc.music?.assetId ? data.media.assets[doc.music.assetId] : null,
    track: doc.music?.track ?? 'auto',
    eventTrackUrl: data.media.musicUrl,
    design,
    library: data.media.musicLibrary ?? {},
  });
  const audio = useRef<HTMLAudioElement>(null);

  // Builder: replaying the opening re-arms the scene.
  useEffect(() => setStarted(openingKind === 'none'), [replayKey, openingKind]);

  useEffect(() => {
    if (preview) return;
    void fetch(`/api/public/events/${data.event.slug}/view`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(guestToken ? { g: guestToken } : {}),
    }).catch(() => undefined); // only a visit count: offline or blocked is fine
  }, [data.event.slug, guestToken, preview]);

  // The host's own heading / handwriting fonts (layout builder), Latin script only.
  const ownDisplay = latin ? doc.custom?.fonts?.display : undefined;
  const ownScript = latin ? doc.custom?.fonts?.script : undefined;
  // Fonts the host picked for single texts on the page.
  const editFonts = siteEditFonts(doc.edits).join('|');
  const fontsHref = useMemo(() => {
    const families: string[] =
      design && latin
        ? [design.fonts.script, design.fonts.serif, design.fonts.body]
        : [lang.fonts.display, lang.fonts.body, getLanguage(data.event.language).fonts.display];
    return googleFontsHref([...families, ...(ownDisplay ? [ownDisplay] : []), ...(ownScript ? [ownScript] : []), ...(editFonts ? editFonts.split('|') : [])]);
  }, [lang, data.event.language, design, latin, ownDisplay, ownScript, editFonts]);
  // Guests mostly open this on a phone from WhatsApp: open the connections for the stylesheet and
  // the font files at once (emitted into <head>), instead of one after the other.
  preconnect('https://fonts.googleapis.com');
  preconnect('https://fonts.gstatic.com', { crossOrigin: 'anonymous' });

  const vars = {
    ...siteVars(data.template.theme, doc.look, lang.fonts, design, latin),
    ...(ownDisplay ? { '--inv-display': `"${ownDisplay}", serif` } : {}),
    ...(ownScript ? { '--inv-script': `"${ownScript}", cursive` } : {}),
  } as React.CSSProperties;
  const ctxData = useMemo(() => ({ ...data, site: doc }), [data, doc]);
  const has = (t: SiteDoc['sections'][number]['type']) => doc.sections.some((s) => s.type === t && !s.hidden);
  const greeting = data.guest ? data.guest.salutation || data.guest.name : null;
  const names = content.primaryNames.filter(Boolean);
  const monogram = names.length ? names.map((n) => [...n][0]).join('') : [...(content.headline || data.event.title)][0] ?? '';
  const first = data.functions[0];

  // Set once the guest pauses: we never restart music they turned off.
  const pausedByGuest = useRef(false);

  /** Resolves true once sound is playing. `playing` itself follows the element's play/pause events. */
  const playMusic = useCallback(async (): Promise<boolean> => {
    const el = audio.current;
    if (!el) return false;
    if (!el.paused) return true;
    try {
      await el.play();
      pausedByGuest.current = false;
      return true;
    } catch (e) {
      // Missing library file → hide the button. NotAllowedError (autoplay block) waits for a tap.
      if (e instanceof DOMException && e.name === 'NotSupportedError') setBrokenUrl(el.getAttribute('src'));
      return false;
    }
  }, []);

  const toggleMusic = useCallback(() => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) void playMusic();
    else {
      pausedByGuest.current = true;
      el.pause();
    }
  }, [playMusic]);

  const playableUrl = musicUrl && musicUrl !== brokenUrl ? musicUrl : null;
  const hasMusic = playableUrl !== null;

  // Start the music as soon as the page is open. Browsers block sound without a gesture, so if
  // autoplay is refused, the guest's first tap / key anywhere on the page starts it (once).
  useEffect(() => {
    if (preview || !started || !hasMusic) return;
    const ac = new AbortController();
    const onGesture = (e: Event) => {
      if (pausedByGuest.current) return ac.abort();
      // A tap on a play button toggles music itself; starting here too would undo it.
      if (e.target instanceof Element && e.target.closest('[data-music-toggle]')) return;
      // Skip events that cannot unlock sound (e.g. the touch-down of a scroll): play() would only fail.
      if (navigator.userActivation && !navigator.userActivation.isActive) return;
      void playMusic().then((ok) => ok && ac.abort());
    };
    for (const type of ['pointerdown', 'keydown', 'touchend']) {
      window.addEventListener(type, onGesture, { capture: true, passive: true, signal: ac.signal });
    }
    void playMusic().then((ok) => {
      if (ok) ac.abort();
      else if (!ac.signal.aborted && !pausedByGuest.current) setNeedsTap(true);
    });
    return () => {
      ac.abort();
      setNeedsTap(false);
    };
  }, [preview, started, hasMusic, playableUrl, playMusic]);

  // Guest switches to another app / tab: pause, and pick up again when they come back.
  useEffect(() => {
    if (!hasMusic) return;
    let resume = false;
    const onVisibility = () => {
      const el = audio.current;
      if (!el) return;
      if (document.hidden) {
        resume = !el.paused;
        if (resume) el.pause();
      } else if (resume && !pausedByGuest.current) {
        resume = false;
        void playMusic();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [hasMusic, playMusic]);

  const music = useMemo(() => ({ available: hasMusic, playing, toggle: toggleMusic }), [hasMusic, playing, toggleMusic]);

  const [linkCopied, setLinkCopied] = useState(false);
  async function share() {
    const url = data.shortUrl;
    const text = `${data.event.title}`;
    if (navigator.share) await navigator.share({ title: text, url }).catch(() => undefined);
    else if (await copyText(url)) {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 1800);
    }
  }

  const branding = data.features.branding;
  const motionClass = level === 'off' ? 'inv-motion-off' : level === 'subtle' ? 'inv-subtle' : '';
  const petalColors = [doc.look.accent ?? data.template.theme.palette.accent, '#F28C0F', '#E8577D'];

  return (
    <MotionContext.Provider value={level}>
      <MusicProvider value={music}>
      <SiteProvider data={ctxData} content={content} language={language} guestToken={guestToken} accessKey={accessKey} preview={preview} words={words}>
      <EditsProvider edits={doc.edits} assets={data.media.assets} texts={!(useAlt && alt)}>
        <link rel="stylesheet" href={fontsHref} />
        <div
          key={replayKey}
          className={`inv-root min-h-svh ${motionClass} ${editing ? 'inv-editing' : ''}`}
          style={{ ...vars, ['--inv-dock' as string]: branding === 'bar' ? '38px' : '0px' }}
          lang={lang.code}
          dir={RTL_LANGUAGES.has(lang.code as LanguageCode) ? 'rtl' : 'ltr'}
        >
          <SaveTheDateRibbon />
          <Opening
            design={design}
            names={names}
            connector={content.connector}
            kind={openingKind}
            label={doc.opening.label || t('Open invitation', 'निमंत्रण खोलें')}
            greeting={greeting}
            title={content.headline || data.event.title}
            monogram={monogram}
            date={first ? new Intl.DateTimeFormat('en-GB', { timeZone: data.event.settings.timezone, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(first.startsAt)).replace(/\//g, ' · ') : null}
            motionOff={level === 'off'}
            onOpen={() => {
              setStarted(true);
              playMusic();
            }}
          />
          {started && <LiveBar doc={doc} nowOverride={liveNow} />}
          {doc.motion.petals && level === 'full' && started && <Petals colors={petalColors} />}
          {design && design.ambient !== 'none' && level !== 'off' && started && (
            <div aria-hidden className="pointer-events-none fixed inset-0 z-[5]">
              <Ambient kind={design.ambient} colors={design.scene.colors.bloom} glow={design.scene.colors.glow} density={level === 'subtle' ? 0.4 : 1} />
            </div>
          )}

          {(() => {
            let band = 0;
            const layout = design?.layout;
            const covered = layout ? LAYOUT_COVERS[layout] : null;
            // "Scroll down" lands on the first section after the cover.
            const mainIdx = doc.sections.findIndex((x, i) => i > 0 && !covered?.has(x.type));
            return doc.sections.map((s, i) => {
              const anchor = i === mainIdx ? 'main' : undefined;
              if (layout && s.type === 'hero') {
                return (
                  <div key={s.id} data-section={s.id}>
                    <LayoutView layout={layout} doc={doc} started={started} />
                  </div>
                );
              }
              if (covered?.has(s.type)) return null;
              if (!design || s.type === 'hero') {
                return (
                  <div key={s.id} id={anchor} data-section={s.id}>
                    <SectionView section={s} doc={doc} started={started} />
                  </div>
                );
              }
              // Design pages: each section sits on the next colour band, joined by the pack's divider.
              const index = band++;
              const b = design.bands[index % design.bands.length]!;
              const vars = bandVars(
                doc.look.primary ? { ...b, primary: doc.look.primary } : b,
                { primary: doc.look.primary ?? design.palette.primary, surface: design.palette.surface, dark: doc.look.dark },
                index,
              );
              return (
                <div key={s.id} id={anchor} data-section={s.id} data-skin={layout} className="inv-band relative" style={vars}>
                  <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] -translate-y-[calc(100%-1px)]">
                    <Divider kind={design.divider} color={String(vars.background)} accent={b.primary} />
                  </div>
                  {design.look && <BandArt lookId={design.look} index={index} />}
                  <div className="relative z-[1]">
                    <SectionView section={s} doc={doc} started={started} />
                  </div>
                </div>
              );
            });
          })()}

          {data.capped && <CappedNote slug={data.event.slug} language={language} />}

          <EntryPass />

          {/* Word of mouth: Premium credits Noyta once at the end; free sites carry the docked bar below. */}
          {branding === 'footer' ? <BrandFooter slug={data.event.slug} language={language} /> : <div className={branding === 'bar' ? 'pb-36' : 'pb-24'} />}

          {/* Floating controls */}
          <div className="fixed right-3 top-3 z-40 flex flex-col gap-2">
            {playableUrl && (
              <>
                <audio
                  ref={audio}
                  src={playableUrl}
                  loop
                  playsInline
                  // A few KB of metadata up front so the song starts at once on open / first tap.
                  preload="metadata"
                  onPlay={() => {
                    setPlaying(true);
                    setNeedsTap(false);
                  }}
                  onPause={() => setPlaying(false)}
                  onError={() => setBrokenUrl(playableUrl)}
                />
                <div className="flex items-center justify-end gap-2">
                  {needsTap && !playing && (
                    <button
                      type="button"
                      data-music-toggle=""
                      onClick={() => void playMusic()}
                      className="inv-music-hint h-9 rounded-full bg-black/55 px-3 text-sm font-semibold text-white"
                    >
                      {t('Tap for music', 'संगीत के लिए टैप करें')}
                    </button>
                  )}
                  <button
                    type="button"
                    data-music-toggle=""
                    onClick={toggleMusic}
                    className="grid size-11 place-items-center rounded-full bg-black/35 text-white"
                    aria-label={playing ? t('Pause music', 'संगीत रोकें') : t('Play music', 'संगीत चलाएँ')}
                  >
                    {playing ? <Pause className="size-5" /> : <Music2 className="size-5" />}
                  </button>
                </div>
              </>
            )}
            {alt && (
              <button
                type="button"
                onClick={() => setUseAlt((v) => !v)}
                className="flex h-11 items-center gap-1.5 rounded-full bg-black/35 px-3 text-sm font-semibold text-white"
                aria-label="Change language"
              >
                <Languages className="size-4" aria-hidden />
                {useAlt ? getLanguage(data.event.language).nativeName : getLanguage(alt.language).nativeName}
              </button>
            )}
          </div>

          {/* Bottom dock (thumb zone): quick actions, and on free sites the Noyta bar under them. */}
          <div className="fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),12px)] z-40 flex flex-col gap-1.5">
          {started && (
            <nav
              aria-label="Quick actions"
              className="mx-auto flex w-full max-w-md items-center justify-around gap-1 rounded-full bg-[var(--inv-primary)] p-1.5 text-[var(--inv-on-primary)] shadow-[0_12px_30px_-12px_rgb(0_0_0/0.6)]"
            >
              {has('rsvp') && data.features.rsvp && (
                <a href="#rsvp" className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-semibold hover:bg-white/10">
                  <CalendarHeart className="size-4" aria-hidden /> {t('RSVP', 'RSVP')}
                </a>
              )}
              {first && (
                <a
                  href={safeHref(first.mapUrl) ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([first.venueName, first.venueAddress].filter(Boolean).join(', '))}`}
                  target="_blank"
                  rel="noopener"
                  className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-semibold hover:bg-white/10"
                >
                  <MapPin className="size-4" aria-hidden /> {t('Venue', 'स्थान')}
                </a>
              )}
              <button type="button" onClick={share} className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-semibold hover:bg-white/10">
                {linkCopied ? <Check className="size-4" aria-hidden /> : <Share2 className="size-4" aria-hidden />}
                <span aria-live="polite">{linkCopied ? t('Link copied', 'लिंक कॉपी हुआ') : t('Share', 'भेजें')}</span>
              </button>
            </nav>
          )}
          {branding === 'bar' && <BrandBar slug={data.event.slug} language={language} />}
          </div>
        </div>
      </EditsProvider>
      </SiteProvider>
      </MusicProvider>
    </MotionContext.Provider>
  );
}
