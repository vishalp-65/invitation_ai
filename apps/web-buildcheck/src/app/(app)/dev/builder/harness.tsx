'use client';

import { artSrc, BUILTIN_TEMPLATES, defaultSiteDoc, eventSettingsSchema, type EventDto, type MediaAssetDto } from '@cardai/shared';
import { SiteBuilder } from '@/features/site-builder/builder';
import { sampleSiteData } from '@/features/site/sample-site';

const ID = '00000000-0000-4000-8000-000000000001';
const now = () => new Date().toISOString();

const MEDIA: MediaAssetDto[] = [
  { id: 'p1', kind: 'photo', url: artSrc('sample-couple'), thumbUrl: artSrc('sample-couple'), contentType: 'image/jpeg', width: 900, height: 1200, createdAt: now() },
  { id: 'p2', kind: 'photo', url: artSrc('sample-couple-2'), thumbUrl: artSrc('sample-couple-2'), contentType: 'image/jpeg', width: 900, height: 1200, createdAt: now() },
  { id: 'p3', kind: 'photo', url: artSrc('sample-family'), thumbUrl: artSrc('sample-family'), contentType: 'image/jpeg', width: 900, height: 1200, createdAt: now() },
];

const EVENT = {
  id: ID,
  slug: 'abhishek-kanika',
  status: 'draft',
  type: 'wedding',
  language: 'en',
  secondaryLanguage: null,
  community: 'hindu-north',
  templateId: BUILTIN_TEMPLATES[0]!.id,
  title: 'Abhishek & Kanika',
  content: { headline: 'Wedding Celebration', primaryNames: ['Abhishek', 'Kanika'], primaryDetails: [], connector: 'weds', message: '', familyLines: [] },
  settings: { ...eventSettingsSchema.parse({}), photoAssetIds: ['p1', 'p2'] },
  design: null,
  functions: [{ id: 'f1', sortOrder: 0, name: 'Wedding', startsAt: '2026-12-11T20:00:00+05:30', venueName: 'Rambagh Palace, Jaipur', venueAddress: 'Jaipur' }],
  features: [],
  credits: {},
  viewCount: 0,
  access: 'owner',
  createdAt: now(),
  updatedAt: now(),
} as unknown as EventDto;

let DOC: ReturnType<typeof defaultSiteDoc> | null = null;
let REV = 1;

/** Stubs `/api/*` and storage uploads so the website builder runs without the backend. */
function installStub() {
  if (typeof window === 'undefined' || (window as { __builderStub?: boolean }).__builderStub) return;
  (window as { __builderStub?: boolean }).__builderStub = true;
  const q = new URLSearchParams(location.search);
  DOC = defaultSiteDoc({ eventType: 'wedding', community: 'hindu-north', primaryNames: ['Abhishek', 'Kanika'], design: q.get('d') ?? null });

  // Uploads: the PUT to storage keeps the file in the page (object URL) with fake progress.
  const uploads = new Map<string, string>();
  const open = XMLHttpRequest.prototype.open;
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest & { __stub?: string }, method: string, url: string | URL, ...rest: unknown[]) {
    const u = String(url);
    if (u.startsWith('https://stub.invalid/')) this.__stub = u.split('/').pop();
    return (open as (...a: unknown[]) => void).call(this, method, url, ...rest);
  } as typeof XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.send = function (this: XMLHttpRequest & { __stub?: string }, body?: Document | XMLHttpRequestBodyInit | null) {
    if (!this.__stub) return send.call(this, body);
    const id = this.__stub;
    uploads.set(id, URL.createObjectURL(body as Blob));
    const total = (body as Blob).size;
    let step = 0;
    const tick = () => {
      step++;
      (this.upload.onprogress as ((e: ProgressEvent) => void) | null)?.(new ProgressEvent('progress', { lengthComputable: true, loaded: Math.min(total, (total * step) / 5), total }));
      if (step < 5) return void setTimeout(tick, 220);
      Object.defineProperty(this, 'status', { value: 200 });
      this.onload?.(new ProgressEvent('load'));
    };
    setTimeout(tick, 200);
  };

  const preview = () => {
    const d = sampleSiteData(0);
    const photos = EVENT.settings.photoAssetIds.map((id) => MEDIA.find((m) => m.id === id)?.url).filter((u): u is string => Boolean(u));
    const assets = Object.fromEntries(MEDIA.map((m) => [m.id, m.url]));
    return { ...d, event: { ...d.event, settings: { ...d.event.settings, ...EVENT.settings } }, media: { ...d.media, photos, assets }, site: DOC };
  };

  const real = window.fetch.bind(window);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const path = new URL(url, location.origin).pathname;
    if (!path.startsWith('/api/')) return real(input, init);
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = () => JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    await new Promise((r) => setTimeout(r, 100));
    if (path === `/api/events/${ID}` && method === 'GET') return json(EVENT);
    if (path === `/api/events/${ID}` && method === 'PATCH') {
      const b = body() as { settings?: Record<string, unknown> };
      if (b.settings) Object.assign(EVENT.settings, b.settings);
      return json(EVENT);
    }
    if (path === `/api/events/${ID}/site` && method === 'GET') return json({ site: DOC, rev: String(REV), isDefault: false, tier: 'premium', shortUrl: 'https://noyta.in/s/demo', vanityAlias: null, vanityUrl: null, hasPassword: false, expiresAt: null, updatedAt: null, visitors: 0 });
    if (path === `/api/events/${ID}/site` && method === 'PUT') {
      const b = body() as { site: typeof DOC; base?: string };
      if (b.base !== String(REV)) return json({ message: 'Changed elsewhere', details: { rev: String(REV), site: DOC } }, 409);
      DOC = b.site;
      return json({ updatedAt: now(), rev: String(++REV) });
    }
    if (path === `/api/events/${ID}/site/preview`) return json(preview());
    // ?fail: photos and saved templates can't be fetched (checks the retry states).
    if (new URLSearchParams(location.search).has('fail') && /\/(media|templates)$/.test(path) && method === 'GET') return json({ message: 'Down' }, 500);
    if (path === `/api/events/${ID}/media`) return json({ items: [...MEDIA].reverse() });
    if (path === `/api/events/${ID}/guests`) return json({ items: [] });
    if (path.startsWith('/api/templates/')) return json(BUILTIN_TEMPLATES[0]);
    if (path === `/api/ai/quota/${ID}`) return json({ background: { used: 1, included: 3, credits: 0, remaining: 2, upgraded: false }, configured: true });
    if (path === '/api/media/presign') {
      const assetId = crypto.randomUUID();
      return json({ assetId, uploadUrl: `https://stub.invalid/${assetId}`, headers: {} });
    }
    const done = path.match(/^\/api\/media\/([^/]+)\/complete$/);
    if (done) {
      const src = uploads.get(done[1]!) ?? artSrc('sample-family');
      const asset: MediaAssetDto = { id: done[1]!, kind: 'photo', url: src, thumbUrl: src, contentType: 'image/webp', width: null, height: null, createdAt: now() };
      MEDIA.push(asset);
      return json(asset, 201);
    }
    if (path === '/api/ai/images') {
      // No model here: hand back the source photo as the "AI" result so the flow can be clicked through.
      const b = body() as { sourceAssetId?: string };
      const src = MEDIA.find((m) => m.id === b.sourceAssetId)?.url ?? artSrc('sample-couple');
      const asset: MediaAssetDto = { id: crypto.randomUUID(), kind: 'ai_image', url: src, thumbUrl: src, contentType: 'image/jpeg', width: null, height: null, createdAt: now() };
      MEDIA.push(asset);
      await new Promise((r) => setTimeout(r, 1200));
      return json(asset, 201);
    }
    return json({ message: 'Not stubbed' }, 404);
  };
}

installStub();

export function BuilderHarness() {
  return <SiteBuilder eventId={ID} />;
}
