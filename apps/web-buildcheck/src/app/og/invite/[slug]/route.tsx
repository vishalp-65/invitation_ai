import { BRAND, getSiteDesign, heroInk, isLockedSite, photoBgFor, type PublicSiteDto, type PublicSiteResponse, type SiteDesign } from '@cardai/shared';
import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import sharp from 'sharp';
import { sampleSiteData } from '@/features/site/sample-site';
import { serverApi } from '@/lib/server-api';
import { dataUrl, fetchImage } from './images';
import { OG_SCENE } from './scene-size';

/**
 * Link-preview picture for an invitation (WhatsApp, Telegram, iMessage, Facebook, X), drawn in the
 * invitation's own website design so the preview looks like the page it opens:
 *
 *   ┌───────────────┬──────────────┬───────────────┐
 *   │ headline      │  the design's │  venue        │
 *   │ Sunday        │  cover scene  │  city         │
 *   │ 14            │  with names   │               │
 *   │ February 2027 │  (as on site) │  noyta.in/x   │
 *   └───────────────┴──────────────┴───────────────┘
 *
 * The scene panel sits in the middle because WhatsApp's small preview crops the centre square.
 * The answer is a JPEG well under 300 KB: WhatsApp skips or shrinks heavier pictures.
 *
 * Satori cannot shape Indic scripts, so text is drawn only when it is Latin; the scene still shows.
 * `/og/invite/__sample?design=<id>` renders the sample wedding in any design (development only).
 */

export const runtime = 'nodejs';

const W = 1200;
const H = 630;
const PANEL = OG_SCENE.w;
const LATIN = /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}\s]*$/u;
const isLatin = (s: string | null | undefined): s is string => Boolean(s) && LATIN.test(s!);

async function googleFont(family: string, text: string, weight = 400): Promise<ArrayBuffer | null> {
  try {
    const q = `family=${encodeURIComponent(family)}:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(`https://fonts.googleapis.com/css2?${q}`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(3000) })).text();
    const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    return src ? await (await fetch(src, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(3000) })).arrayBuffer() : null;
  } catch {
    return null;
  }
}

async function loadSite(slug: string, req: NextRequest): Promise<PublicSiteResponse | null> {
  if (slug === '__sample' && process.env.NODE_ENV !== 'production') {
    const s = sampleSiteData(Number(req.nextUrl.searchParams.get('photos') ?? 0));
    return { ...s, site: { ...s.site, design: req.nextUrl.searchParams.get('design') ?? s.site.design } } as PublicSiteDto;
  }
  try {
    // Fresh details: chat apps keep the picture for good. The finished picture is what gets cached.
    return await serverApi<PublicSiteResponse>(`/public/events/${encodeURIComponent(slug)}`, 0);
  } catch {
    return null;
  }
}

/** The site's design pack (older sites without one get the plain modern design). */
function designOf(site: PublicSiteDto): SiteDesign {
  return getSiteDesign(site.site.design) ?? getSiteDesign('modern-minimal')!;
}

async function toJpeg(res: ImageResponse, cache = 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400'): Promise<Response> {
  const jpg = await sharp(Buffer.from(await res.arrayBuffer())).jpeg({ quality: 84, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
  return new Response(new Uint8Array(jpg), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': cache },
  });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const site = await loadSite(slug, req);
  // Not found, or the API did not answer: not worth remembering for an hour.
  if (!site) return toJpeg(fallback(), 'public, max-age=30');
  if (isLockedSite(site)) return toJpeg(await locked(site.title, site.coverUrl));

  const design = designOf(site);
  const c = site.event.content;
  const colors = design.scene.colors;
  const ink = heroInk(design);
  const trim = colors.trim;
  const night = design.scene.night;

  // Cover text, the way the website's hero shows it.
  const names = c.primaryNames.filter(Boolean);
  const latinNames = names.every(isLatin) ? names : [];
  const connector = isLatin(c.connector) ? c.connector : '&';
  const headline = isLatin(c.headline) ? c.headline : isLatin(site.event.title) && !latinNames.length ? site.event.title : '';

  const f = site.functions[0];
  const tz = site.event.settings.timezone;
  const part = (o: Intl.DateTimeFormatOptions) => (f ? new Intl.DateTimeFormat('en-IN', { timeZone: tz, ...o }).format(new Date(f.startsAt)) : '');
  const weekday = part({ weekday: 'long' });
  const day = part({ day: 'numeric' });
  const monthYear = part({ month: 'long', year: 'numeric' });
  const time = part({ hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  const venue = isLatin(f?.venueName) ? f!.venueName! : '';
  const city = f?.venueAddress
    ?.split(',')
    .map((s) => s.trim())
    .filter((s) => s && !/^\d/.test(s))
    .slice(-2)
    .join(', ');
  const place = isLatin(city) && city !== venue ? city : '';
  const link = site.shortUrl.replace(/^https?:\/\//, '');

  // The host's photo framed on the cover: photo-first designs, or a hero that shows it.
  const hero = site.site.sections.find((s) => s.type === 'hero');
  const showPhoto = design.look || (hero && 'showPhoto' in hero && hero.showPhoto) || photoBgFor(site.event.settings, site.media.photos, 'site');
  const photoUrl = showPhoto ? (site.media.photos[0] ?? null) : null;

  // The cover scene is pre-drawn per design at build time (scripts/og-scenes.tsx).
  const sceneUrl = `${req.nextUrl.origin}/og-scenes/${encodeURIComponent(design.id)}.jpg`;
  const [scene, photo] = await Promise.all([fetchImage(sceneUrl, PANEL, H, true, 86400), photoUrl ? fetchImage(photoUrl, 300, 380, true) : null]);

  const raw = `${headline}${latinNames.join('')}${connector}${weekday}${day}${monthYear}${time}${venue}${place}${link}Venue You are invited&·`;
  const text = raw + raw.toUpperCase(); // the headline and labels are drawn in capitals
  const [script, serif, body] = await Promise.all([googleFont(design.fonts.script, text), googleFont(design.fonts.serif, text), googleFont(design.fonts.body, text)]);
  const fonts = [
    script && { name: 'Script', data: script, weight: 400 as const, style: 'normal' as const },
    serif && { name: 'Serif', data: serif, weight: 400 as const, style: 'normal' as const },
    body && { name: 'Body', data: body, weight: 400 as const, style: 'normal' as const },
  ].filter((x) => !!x);

  const longest = Math.max(0, ...latinNames.map((n) => n.length));
  const nameSize = longest > 12 ? 44 : longest > 9 ? 52 : 62;
  const shadow = night ? { textShadow: '0 2px 18px rgba(0,0,0,0.55)' } : {}; // Satori rejects an undefined textShadow
  // Side columns sit on the bare sky: the cover ink can be meant for a painted arch (cream on
  // maroon), so day designs use the page's own text and heading colours there.
  const sideInk = night ? ink : design.palette.text;
  const accent = night ? trim : design.palette.primary;
  const col = { display: 'flex', flexDirection: 'column', alignItems: 'center' } as const;
  const side = { ...col, justifyContent: 'center', width: (W - PANEL) / 2, height: H, padding: '0 40px', textAlign: 'center', color: sideInk } as const;
  const rule = <div style={{ display: 'flex', width: 56, height: 1.5, background: accent, margin: '24px 0' }} />;
  const edge = { position: 'absolute', top: 0, bottom: 0, width: 1.5, background: trim, opacity: 0.7, display: 'flex' } as const;

  const img = (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', fontFamily: 'Body', background: `linear-gradient(180deg, ${colors.skyTop} 0%, ${colors.skyBottom} 100%)` }}>
      {/* when */}
      <div style={side}>
        {headline ? <div style={{ display: 'flex', fontSize: 19, letterSpacing: 5, textTransform: 'uppercase', opacity: 0.85, lineHeight: 1.5, color: accent }}>{headline}</div> : null}
        {headline && f ? rule : null}
        {f ? (
          <div style={col}>
            <div style={{ display: 'flex', fontFamily: 'Serif', fontSize: 30, opacity: 0.9 }}>{weekday}</div>
            <div style={{ display: 'flex', fontFamily: 'Serif', fontSize: 128, lineHeight: 1, marginTop: 8, color: accent, ...shadow }}>{day}</div>
            <div style={{ display: 'flex', fontFamily: 'Serif', fontSize: 34, marginTop: 10 }}>{monthYear}</div>
            {time ? <div style={{ display: 'flex', fontSize: 19, letterSpacing: 3, marginTop: 14, opacity: 0.75 }}>{time}</div> : null}
          </div>
        ) : null}
      </div>

      {/* the website's cover, as it opens */}
      <div style={{ display: 'flex', position: 'relative', width: PANEL, height: H, color: ink }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {scene ? <img src={dataUrl(scene, 'image/jpeg')} alt="" width={PANEL} height={H} style={{ position: 'absolute', top: 0, left: 0 }} /> : null}
        <div style={{ ...edge, left: 0 }} />
        <div style={{ ...edge, right: 0 }} />
        <div style={{ ...col, position: 'absolute', top: photo ? 70 : 96, left: 0, width: PANEL, padding: '0 26px', textAlign: 'center', ...shadow }}>
          {latinNames.length > 0 ? (
            <div style={col}>
              <div style={{ display: 'flex', fontFamily: 'Script', fontSize: nameSize, lineHeight: 1.12 }}>{latinNames[0]}</div>
              {latinNames[1] ? <div style={{ display: 'flex', fontFamily: 'Script', fontSize: Math.round(nameSize * 0.5), lineHeight: 1.2 }}>{connector}</div> : null}
              {latinNames[1] ? <div style={{ display: 'flex', fontFamily: 'Script', fontSize: nameSize, lineHeight: 1.12 }}>{latinNames[1]}</div> : null}
            </div>
          ) : headline ? (
            <div style={{ display: 'flex', fontFamily: 'Script', fontSize: 52, lineHeight: 1.1 }}>{headline}</div>
          ) : null}
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={dataUrl(photo, 'image/jpeg')} alt="" width={150} height={190} style={{ marginTop: 20, objectFit: 'cover', borderRadius: '75px 75px 6px 6px', border: `2px solid ${trim}` }} />
          ) : null}
        </div>
      </div>

      {/* where */}
      <div style={side}>
        {venue ? (
          <div style={col}>
            <div style={{ display: 'flex', fontSize: 18, letterSpacing: 5, textTransform: 'uppercase', opacity: 0.85, color: accent }}>Venue</div>
            <div style={{ display: 'flex', fontFamily: 'Serif', fontSize: venue.length > 28 ? 32 : 40, lineHeight: 1.15, marginTop: 16 }}>{venue}</div>
            {place ? <div style={{ display: 'flex', fontSize: 21, marginTop: 12, opacity: 0.8 }}>{place}</div> : null}
          </div>
        ) : (
          <div style={{ display: 'flex', fontFamily: 'Script', fontSize: 46 }}>You are invited</div>
        )}
        {rule}
        <div style={{ display: 'flex', fontSize: 21, letterSpacing: 0.5, padding: '10px 22px', borderRadius: 999, border: `1.5px solid ${accent}` }}>{link}</div>
      </div>
    </div>
  );

  return toJpeg(new ImageResponse(img, { width: W, height: H, fonts: fonts.length ? fonts : undefined }));
}

/** A private (password / guest-list) page: only its title and cover are public. */
async function locked(title: string, coverUrl: string | null): Promise<ImageResponse> {
  const name = isLatin(title) ? title : '';
  const [cover, serif, sans] = await Promise.all([
    coverUrl ? fetchImage(coverUrl, 340, 500, true) : null,
    googleFont('Cormorant Garamond', `${name}A private invitation`, 500),
    googleFont('Jost', 'A PRIVATE INVITATION', 400),
  ]);
  const gold = '#F2C14E'; // berry and gold, like the password page it opens
  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 64, background: '#470A2B', color: '#FFFFFF', fontFamily: 'Sans' }}>
        <div style={{ position: 'absolute', top: 22, left: 22, right: 22, bottom: 22, border: `1.5px solid ${gold}`, opacity: 0.55, display: 'flex' }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover && <img src={dataUrl(cover, 'image/jpeg')} alt="" width={340} height={500} style={{ borderRadius: 6, border: `2px solid ${gold}` }} />}
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 560 }}>
          <div style={{ fontSize: 22, letterSpacing: 6, color: gold }}>A PRIVATE INVITATION</div>
          {name && <div style={{ fontFamily: 'Serif', fontSize: name.length > 24 ? 60 : 80, lineHeight: 1.05, marginTop: 20 }}>{name}</div>}
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        ...(serif ? [{ name: 'Serif', data: serif, weight: 500 as const, style: 'normal' as const }] : []),
        ...(sans ? [{ name: 'Sans', data: sans, weight: 400 as const, style: 'normal' as const }] : []),
      ],
    },
  );
}

function fallback(): ImageResponse {
  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#000000', color: '#FFFFFF', fontSize: 64 }}>
        {BRAND.name}
      </div>
    ),
    { width: W, height: H },
  );
}
