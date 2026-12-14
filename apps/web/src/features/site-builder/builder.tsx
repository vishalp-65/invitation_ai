'use client';

import {
  lockedInDoc,
  newSection,
  SECTION_INFO,
  SECTION_TIER,
  SITE_SECTION_TYPES,
  tierAtLeast,
  type GuestDto,
  type PublicSiteDto,
  type SiteDoc,
  type SiteSection,
  type SiteSectionType,
  type SiteSettingsDto,
} from '@cardai/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  ChevronLeft,
  CloudUpload,
  Copy,
  ExternalLink,
  Eye,
  Images,
  LayoutList,
  Lock,
  Monitor,
  MousePointer2,
  Palette,
  PanelLeftClose,
  Radio,
  Redo2,
  RotateCcw,
  Share2,
  Smartphone,
  Sparkles,
  Tablet,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button, ButtonLink } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { api, ApiError } from '@/lib/api';
import { qk, useEvent } from '@/lib/hooks';
import { useTemplate } from '@/lib/template-hooks';
import { AiPanel, LivePanel, LookPanel, SharePanel } from './panels';
import { PublishCard } from './publish-card';
import { useEventMedia } from '@/features/event/use-event-props';
import { PhotosPanel } from './photos-panel';
import { LayoutPanel } from './layout-panel';
import { QrSettingsCard } from '@/features/event/qr-settings';
import type { CanvasSelection, PhotoMode, PreviewMessage, SectionAction } from './protocol';
import { PhotoField, SectionEditor, type EditorCtx } from './section-editor';
import { CanvasToolbar } from './canvas-toolbar';
import { SectionsList } from './sections-list';
import { deleteSection, duplicateSection, moveSection, patchEdit, photoSlot, writeText } from './edit-map';
import { track } from '@/lib/track';

/** The builder is a short path: pick a design, fill the page, fine-tune, publish; Live is for the day. */
type Tab = 'design' | 'photos' | 'content' | 'style' | 'publish' | 'live';
const TABS: Array<{ id: Tab; label: string; icon: typeof Sparkles }> = [
  { id: 'design', label: 'Design', icon: Wand2 },
  { id: 'photos', label: 'Photos', icon: Images },
  { id: 'content', label: 'Sections', icon: LayoutList },
  { id: 'style', label: 'Style', icon: Palette },
  { id: 'publish', label: 'Publish', icon: Share2 },
  { id: 'live', label: 'Live', icon: Radio },
];

const TIER_NAME = { free: 'Free', premium: 'Site Premium', royale: 'Site Royale' } as const;
type Device = 'phone' | 'tablet' | 'desktop';
const DEVICE_WIDTH: Record<Device, string> = { phone: 'w-[400px]', tablet: 'w-[800px]', desktop: 'w-full max-w-[1280px]' };
const DEVICES: Array<{ id: Device; label: string; icon: typeof Smartphone }> = [
  { id: 'phone', label: 'Phone preview', icon: Smartphone },
  { id: 'tablet', label: 'Tablet preview', icon: Tablet },
  { id: 'desktop', label: 'Computer preview', icon: Monitor },
];
const HISTORY_MAX = 80;
/** Edits closer together than this undo as one step (typing, dragging a slider). */
const HISTORY_MERGE_MS = 700;

function isTyping(t: EventTarget | null) {
  return t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

interface CanvasHandlers {
  onSelect: (sel: CanvasSelection | null, section: string | null) => void;
  onEdit: (key: string, patch: Parameters<typeof patchEdit>[2]) => void;
  onText: (key: string, text: string) => void;
  onSection: (id: string, action: SectionAction) => void;
  onKey: (key: 'undo' | 'redo') => void;
}

function PreviewFrame({
  data,
  doc,
  replay,
  scrollTo,
  device,
  editing,
  sel,
  section,
  photoMode,
  typeReq,
  handlers,
}: {
  data: PublicSiteDto;
  doc: SiteDoc;
  replay: number;
  /** A fresh object per request, so picking the same section again scrolls again. */
  scrollTo: { id: string } | null;
  device: Device;
  editing: boolean;
  photoMode: PhotoMode;
  sel: string | null;
  section: string | null;
  typeReq: { key: string; n: number } | null;
  handlers: CanvasHandlers;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  /** Bumps on every (re)load of the frame, so it gets the page data again. */
  const [ready, setReady] = useState(0);
  const sentData = useRef<PublicSiteDto | null>(null);
  const post = useCallback((m: PreviewMessage) => frame.current?.contentWindow?.postMessage(m, window.location.origin), []);
  const h = useRef(handlers);
  h.current = handlers;

  useEffect(() => {
    const onMessage = (e: MessageEvent<PreviewMessage>) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const m = e.data;
      if (m?.type === 'site-preview-ready') {
        sentData.current = null;
        setReady((n) => n + 1);
      }
      else if (m?.type === 'site-select') h.current.onSelect(m.sel, m.section);
      else if (m?.type === 'site-edit') h.current.onEdit(m.key, m.patch);
      else if (m?.type === 'site-text') h.current.onText(m.key, m.text);
      else if (m?.type === 'site-section') h.current.onSection(m.id, m.action);
      else if (m?.type === 'site-key') h.current.onKey(m.key);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);
  // The page data (media, functions…) is large and rarely changes: it only travels when it did.
  useEffect(() => {
    if (!ready) return;
    const fresh = sentData.current !== data;
    sentData.current = data;
    post({ type: 'site-preview', ...(fresh ? { data } : {}), doc, replay });
  }, [ready, data, doc, replay, post]);
  useEffect(() => {
    if (ready) post({ type: 'site-editor', on: editing, key: sel, section, photoMode });
  }, [ready, editing, sel, section, photoMode, post]);
  useEffect(() => {
    if (ready && typeReq) {
      post({ type: 'site-type', key: typeReq.key });
      frame.current?.focus();
    }
  }, [ready, typeReq, post]);
  useEffect(() => {
    if (ready && scrollTo) post({ type: 'site-scroll', sectionId: scrollTo.id });
  }, [ready, scrollTo, post]);

  return (
    <div className={`mx-auto h-full max-w-full ${DEVICE_WIDTH[device]} transition-[width] duration-300`}>
      <div className={`h-full overflow-hidden bg-black ${device === 'desktop' ? 'rounded-xl border border-ink/10' : `${device === 'phone' ? 'rounded-[40px]' : 'rounded-[28px]'} border-[9px] border-[#14141c] max-sm:rounded-none max-sm:border-0`}`}>
        <iframe ref={frame} src="/preview/site" title="Website preview" className="size-full border-0 bg-white" />
      </div>
    </div>
  );
}

export function SiteBuilder({ eventId }: { eventId: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: event } = useEvent(eventId);
  // The card's design family: its matching website/video pack leads the design picker.
  const { data: cardTemplate } = useTemplate(event?.templateId);
  const settings = useQuery({ queryKey: ['site', eventId], queryFn: () => api<SiteSettingsDto>(`/events/${eventId}/site`) });
  const preview = useQuery({ queryKey: ['site', eventId, 'preview'], queryFn: () => api<PublicSiteDto>(`/events/${eventId}/site/preview`) });
  const media = useEventMedia(eventId);
  const guests = useQuery({ queryKey: qk.guests(eventId), queryFn: () => api<{ items: GuestDto[] }>(`/events/${eventId}/guests`), select: (d) => d.items });

  const [doc, setDocState] = useState<SiteDoc | null>(null);
  const [tab, setTab] = useState<Tab>('content');
  /** Side panel (desktop) / bottom sheet (phones). Phones start on the page itself. */
  const [panelOpen, setPanelOpen] = useState(true);
  const [aiOpen, setAiOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [scrollTo, setScrollTo] = useState<{ id: string } | null>(null);
  const [canvasSel, setCanvasSel] = useState<CanvasSelection | null>(null);
  const [editing, setEditing] = useState(true);
  const [typeReq, setTypeReq] = useState<{ key: string; n: number } | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [adding, setAdding] = useState<{ at: number | null } | null>(null);
  const [replay, setReplay] = useState(0);
  const [device, setDevice] = useState<Device>('phone');
  /** What dragging a photo does (kept while the host moves between photos). */
  const [photoMode, setPhotoMode] = useState<PhotoMode>('move');
  const [assets, setAssets] = useState<Record<string, string>>({});
  const [save, setSave] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved');
  const [, setHistoryTick] = useState(0);
  const dirty = useRef(false);
  const docRef = useRef<SiteDoc | null>(null);
  docRef.current = doc;
  const history = useRef<{ past: SiteDoc[]; future: SiteDoc[]; at: number }>({ past: [], future: [], at: 0 });

  // Phones start on the page itself; crossing into phone size closes the panel again.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    if (mq.matches) setPanelOpen(false);
    const onChange = (e: MediaQueryListEvent) => e.matches && setPanelOpen(false);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  /** Saves pending edits now (the AI draft builds on the saved page). */
  const flush = useCallback(async () => {
    if (!dirty.current || !docRef.current) return;
    setSave('saving');
    await api(`/events/${eventId}/site`, { method: 'PUT', json: { site: docRef.current } });
    dirty.current = false;
    setSave('saved');
  }, [eventId]);

  // First load: start from the saved (or default) document. A brand-new page starts on "Design".
  useEffect(() => {
    if (settings.data && !doc) {
      setDocState(settings.data.site);
      if (settings.data.isDefault) setTab('design');
    }
  }, [settings.data, doc]);

  // Picking another opening plays it in the preview straight away.
  const openingKind = doc?.opening.kind;
  const lastOpening = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (lastOpening.current && openingKind && openingKind !== lastOpening.current) setReplay((r) => r + 1);
    lastOpening.current = openingKind;
  }, [openingKind]);
  useEffect(() => {
    if (preview.data) setAssets((a) => ({ ...preview.data.media.assets, ...a }));
  }, [preview.data]);

  /** Every change goes through here: one undo step per burst of edits. */
  const setDoc = useCallback((fn: (d: SiteDoc) => void) => {
    const current = docRef.current;
    if (!current) return;
    const next = structuredClone(current);
    fn(next);
    const h = history.current;
    const now = Date.now();
    if (now - h.at > HISTORY_MERGE_MS || !h.past.length) {
      h.past.push(current);
      if (h.past.length > HISTORY_MAX) h.past.shift();
    }
    h.at = now;
    h.future = [];
    docRef.current = next;
    dirty.current = true;
    setSave('dirty');
    setDocState(next);
    setHistoryTick((t) => t + 1);
  }, []);

  const step = useCallback((dir: 'undo' | 'redo') => {
    const h = history.current;
    const current = docRef.current;
    const from = dir === 'undo' ? h.past : h.future;
    const to = dir === 'undo' ? h.future : h.past;
    const next = from.pop();
    if (!next || !current) return;
    to.push(current);
    h.at = 0;
    docRef.current = next;
    dirty.current = true;
    setSave('dirty');
    setDocState(next);
    setHistoryTick((t) => t + 1);
  }, []);

  // Undo / redo / Esc from the keyboard (the canvas forwards its own).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        step(e.shiftKey ? 'redo' : 'undo');
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        step('redo');
      } else if (e.key === 'Escape') setCanvasSel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  // Debounced autosave.
  useEffect(() => {
    if (!doc || !dirty.current) return;
    const t = setTimeout(async () => {
      setSave('saving');
      try {
        await api(`/events/${eventId}/site`, { method: 'PUT', json: { site: doc } });
        dirty.current = false;
        setSave('saved');
      } catch (err) {
        setSave('error');
        toast.error(err instanceof ApiError ? err.message : 'Could not save. Check your connection.');
      }
    }, 800);
    return () => clearTimeout(t);
  }, [doc, eventId]);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const publish = useMutation({
    mutationFn: () => api(`/events/${eventId}/publish`, { method: 'POST' }),
    onSuccess: () => {
      track('site_published');
      toast.success('Your website is live');
      void qc.invalidateQueries({ queryKey: qk.event(eventId) });
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const tier = settings.data?.tier ?? 'free';
  const onUpgrade = useCallback(() => router.push(`/dashboard/events/${eventId}?upgrade=site`), [router, eventId]);
  // Small copies for every picker in the builder (the full photo is only for the page itself).
  const thumbs = useMemo(() => Object.fromEntries((media.data ?? []).filter((m) => m.thumbUrl).map((m) => [m.id, m.thumbUrl!])), [media.data]);
  const groups = useMemo(() => [...new Set((guests.data ?? []).map((g) => g.groupLabel?.trim()).filter((g): g is string => Boolean(g)))], [guests.data]);
  const names = useMemo(() => event?.content.primaryNames.filter(Boolean) ?? [], [event?.content.primaryNames]);
  const ctx: EditorCtx = useMemo(
    () => ({
      eventId,
      functions: event?.functions ?? [],
      assets,
      thumbs,
      addAsset: (id, url) => setAssets((a) => ({ ...a, [id]: url })),
      tier,
      groups,
      onUpgrade,
      names,
      photoCount: event?.settings.photoAssetIds.length ?? 0,
    }),
    [eventId, event?.functions, assets, thumbs, tier, groups, onUpgrade, names, event?.settings.photoAssetIds.length],
  );
  const previewData = useMemo(() => (preview.data ? { ...preview.data, media: { ...preview.data.media, assets } } : null), [preview.data, assets]);

  const openPanel = useCallback((t: Tab) => {
    setTab(t);
    setPanelOpen(true);
  }, []);

  const sectionAction = useCallback(
    (id: string, action: SectionAction) => {
      const d = docRef.current;
      if (!d) return;
      const i = d.sections.findIndex((s) => s.id === id);
      if (i < 0) return;
      if (action === 'up' || action === 'down') setDoc((x) => moveSection(x, i, i + (action === 'up' ? -1 : 1)));
      else if (action === 'hide') setDoc((x) => void (x.sections[i]!.hidden = !x.sections[i]!.hidden));
      else if (action === 'duplicate') {
        const out = { id: null as string | null };
        setDoc((x) => void (out.id = duplicateSection(x, id)));
        if (out.id) toast.success('Section copied');
      } else if (action === 'delete') {
        const s = d.sections[i]!;
        setDoc((x) => deleteSection(x, id));
        setCanvasSel(null);
        if (selected === id) setSelected(null);
        toast(`${s.title || SECTION_INFO[s.type].label} removed`, { action: { label: 'Undo', onClick: () => step('undo') } });
      } else if (action === 'add') setAdding({ at: i + 1 });
      else if (action === 'edit') {
        setSelected(id);
        openPanel('content');
      }
    },
    [setDoc, selected, step, openPanel],
  );

  const handlers: CanvasHandlers = {
    onSelect: (sel, section) => {
      setCanvasSel(sel);
      if (section) setSelected(section);
      // Tapping a section on a computer opens its settings when the Sections panel is showing.
      if (!sel && section && tab === 'content') setSelected(section);
    },
    onEdit: (key, patch) => setDoc((d) => patchEdit(d, key, patch)),
    onText: (key, text) => setDoc((d) => writeText(d, key, text, names)),
    onSection: sectionAction,
    onKey: step,
  };

  if (settings.error || preview.error) {
    return (
      <div className="grid min-h-svh place-items-center bg-workspace px-6 text-center text-ink">
        <div>
          <p className="text-xl">This invitation could not be opened.</p>
          <p className="mt-1 text-ink-soft">{(settings.error ?? preview.error)?.message}</p>
          <ButtonLink href="/dashboard" className="mt-5">
            My invitations
          </ButtonLink>
        </div>
      </div>
    );
  }
  if (!doc || !event || !settings.data || !previewData) {
    return <div className="grid min-h-svh place-items-center bg-workspace text-ink-soft">Loading the website builder…</div>;
  }

  const locked = lockedInDoc(doc, tier);
  const current = doc.sections.find((s) => s.id === selected) ?? null;
  const palette = previewData.template.theme.palette;
  const liveUrl = settings.data.vanityUrl ?? settings.data.shortUrl;
  const slot = canvasSel?.kind === 'photo' ? photoSlot(doc, canvasSel.key, names) : null;
  const replaceLabel = slot?.value || doc.edits?.[canvasSel?.key ?? '']?.asset ? 'Photo for this place' : 'Pick a photo for this place';
  const canUndo = history.current.past.length > 0;
  const canRedo = history.current.future.length > 0;

  const select = (id: string) => {
    setSelected(id);
    setScrollTo({ id });
    setCanvasSel(null);
  };
  const add = (type: SiteSectionType) => {
    const s = newSection(type, doc.sections.map((x) => x.id));
    const at = adding?.at ?? null;
    setDoc((x) => {
      // Where the host asked, else before the closing section, if there is one.
      const closing = x.sections.findIndex((y) => y.type === 'closing');
      x.sections.splice(at ?? (closing >= 0 ? closing : x.sections.length), 0, s);
    });
    setAdding(null);
    setSelected(s.id);
    setScrollTo({ id: s.id });
    setTab('content');
  };

  const saveLabel = save === 'saving' ? 'Saving…' : save === 'dirty' ? 'Unsaved' : save === 'error' ? 'Not saved' : 'Saved';

  const panel = (
    <div className="flex flex-col gap-6 p-5">
      {tab === 'design' && (
        <>
          {settings.data.isDefault && (
            <div className="rounded-[12px] border border-ink/10 bg-ink/[0.03] p-4 text-sm">
              <p className="font-semibold">This is your invitation website</p>
              <p className="mt-1 text-ink-soft">
                One link with your names, events, venue map, RSVP and wishes. Pick a design below, then click any text or photo on the page to change it. Your card image and video are made in the invitation’s Share tab.
              </p>
            </div>
          )}
          <LookPanel part="design" doc={doc} tier={tier} setDoc={setDoc} palette={{ primary: palette.primary, accent: palette.accent, background: palette.background }} eventType={event.type} community={event.community} cardDesign={cardTemplate?.design} ctx={ctx} />
          {/* Layout designs (chat, boarding pass…): their own words, photos, colours and fonts. */}
          <LayoutPanel doc={doc} setDoc={setDoc} ctx={ctx} language={event.language} photoUrls={(previewData.media.photos ?? []).map((u, i) => thumbs[event.settings.photoAssetIds[i] ?? ''] ?? u)} />
          <Button onClick={() => setTab('photos')} className="self-end">
            Next: photos
          </Button>
        </>
      )}
      {tab === 'photos' && (
        <>
          <PhotosPanel event={event} doc={doc} setDoc={setDoc} onChange={() => void preview.refetch()} onUpgrade={onUpgrade} />
          <Button onClick={() => setTab('content')} className="self-end">
            Next: sections
          </Button>
        </>
      )}
      {tab === 'content' &&
        (current ? (
          <div className="flex flex-col gap-4">
            <Button variant="quiet" size="sm" className="self-start" onClick={() => setSelected(null)}>
              <ChevronLeft className="size-4" /> All sections
            </Button>
            <SectionEditor
              section={current}
              ctx={ctx}
              locked={tierAtLeast(tier, SECTION_TIER[current.type]) ? null : SECTION_TIER[current.type]}
              onChange={(next: SiteSection) => setDoc((x) => void (x.sections = x.sections.map((y) => (y.id === next.id ? next : y))))}
            />
          </div>
        ) : (
          <>
            <div className="rounded-[12px] border border-ink/10">
              <button type="button" onClick={() => setAiOpen((o) => !o)} aria-expanded={aiOpen} className="flex w-full items-center gap-3 p-4 text-left">
                <Sparkles className="size-5 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Write my page with AI</span>
                  <span className="block text-sm text-ink-soft">Welcome note, your story, FAQs and dress code in your language.</span>
                </span>
                <ChevronLeft className={`size-4 shrink-0 transition-transform ${aiOpen ? 'rotate-90' : '-rotate-90'}`} aria-hidden />
              </button>
              {aiOpen && (
                <div className="border-t border-ink/10 p-4">
                  <AiPanel eventId={eventId} beforeDraft={flush} onDraft={(d) => setDoc((x) => Object.assign(x, d))} />
                </div>
              )}
            </div>
            <div className="rounded-[12px] bg-[#7B61FF]/[0.07] p-3.5 text-sm">
              <p className="flex items-center gap-1.5 font-semibold">
                <MousePointer2 className="size-4" aria-hidden /> Edit right on the page
              </p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-ink-soft">
                <li>Click a text or photo to select it, then drag to move it.</li>
                <li>Double-click a text to type. Corners resize, the top dot rotates.</li>
                <li>Photos: Move places them on the page, Fit slides and zooms the image, Crop cuts the edges. Add looks, overlays, frames and borders from the toolbar.</li>
                <li>Arrow keys nudge, Delete hides, Ctrl+Z undoes.</li>
              </ul>
            </div>
            <SectionsList
              doc={doc}
              tier={tier}
              selected={selected}
              onSelect={select}
              onMove={(from, to) => setDoc((x) => moveSection(x, from, to))}
              onToggle={(id) => sectionAction(id, 'hide')}
              onDuplicate={(id) => sectionAction(id, 'duplicate')}
              onDelete={(id) => sectionAction(id, 'delete')}
              onAdd={() => setAdding({ at: null })}
            />
          </>
        ))}
      {tab === 'style' && <LookPanel part="style" doc={doc} tier={tier} setDoc={setDoc} palette={{ primary: palette.primary, accent: palette.accent, background: palette.background }} eventType={event.type} community={event.community} cardDesign={cardTemplate?.design} ctx={ctx} />}
      {tab === 'publish' && (
        <>
          <PublishCard published={event.status === 'published'} liveUrl={liveUrl} slug={event.slug} title={event.title} onPublish={() => publish.mutate()} publishing={publish.isPending} />
          <SharePanel event={event} settings={settings.data} doc={doc} setDoc={setDoc} onUpgrade={onUpgrade} />
          <QrSettingsCard event={event} onChange={() => void preview.refetch()} />
        </>
      )}
      {tab === 'live' && (
        <LivePanel
          eventId={eventId}
          liveUrl={liveUrl}
          title={event.title}
          live={doc.live?.enabled ?? true}
          setLive={(on) => setDoc((x) => void (x.live = { enabled: on }))}
          tier={tier}
          onUpgrade={onUpgrade}
          sections={doc.sections}
          showSection={(type) =>
            setDoc((x) => {
              const s = x.sections.find((y) => y.type === type);
              if (s) s.hidden = false;
              else {
                const closing = x.sections.findIndex((y) => y.type === 'closing');
                x.sections.splice(closing >= 0 ? closing : x.sections.length, 0, newSection(type, x.sections.map((y) => y.id)));
              }
            })
          }
        />
      )}
    </div>
  );

  const toolbar = editing ? (
    <CanvasToolbar
      doc={doc}
      setDoc={setDoc}
      sel={canvasSel}
      palette={{ primary: palette.primary, accent: palette.accent, background: palette.background }}
      names={names}
      photoMode={photoMode}
      setPhotoMode={setPhotoMode}
      onType={() => canvasSel && setTypeReq((t) => ({ key: canvasSel.key, n: (t?.n ?? 0) + 1 }))}
      onReplace={() => setReplacing(true)}
      onEditSection={() => canvasSel?.section && sectionAction(canvasSel.section, 'edit')}
      onClose={() => setCanvasSel(null)}
    />
  ) : (
    <div className="flex min-h-[52px] items-center gap-2 px-4 text-sm text-ink-soft">
      <Eye className="size-4" aria-hidden /> Preview: the page works like it will for guests. Switch to Edit to change things.
    </div>
  );

  return (
    <div className="flex h-svh flex-col bg-workspace text-ink">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-1.5 border-b border-ink/10 bg-surface px-2 sm:h-16 sm:gap-2 sm:px-4">
        <Link href={`/dashboard/events/${eventId}`} className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-ink/[0.04]" aria-label="Back to invitation">
          <ChevronLeft className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{event.title}</p>
          <p className="flex items-center gap-1.5 text-xs text-ink-soft" aria-live="polite">
            {save === 'saved' ? <Check className="size-3.5" aria-hidden /> : <CloudUpload className="size-3.5" aria-hidden />}
            {saveLabel}
            <span className="max-sm:hidden"> · {TIER_NAME[tier]}</span>
          </p>
        </div>
        <div className="flex items-center">
          <Button size="icon" variant="quiet" aria-label="Undo (Ctrl+Z)" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => step('undo')}>
            <Undo2 className="size-4" />
          </Button>
          <Button size="icon" variant="quiet" aria-label="Redo (Ctrl+Shift+Z)" title="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={() => step('redo')}>
            <Redo2 className="size-4" />
          </Button>
        </div>
        <div className="flex items-center gap-0.5 rounded-full border border-ink/10 p-0.5" role="group" aria-label="Mode">
          <button type="button" aria-pressed={editing} onClick={() => setEditing(true)} className="flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-soft aria-pressed:bg-ink aria-pressed:text-surface touch:h-9 touch:px-3.5">
            <MousePointer2 className="size-3.5" aria-hidden /> <span className="max-sm:hidden">Edit</span>
          </button>
          <button
            type="button"
            aria-pressed={!editing}
            onClick={() => {
              setEditing(false);
              setCanvasSel(null);
            }}
            className="flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-soft aria-pressed:bg-ink aria-pressed:text-surface touch:h-9 touch:px-3.5"
          >
            <Eye className="size-3.5" aria-hidden /> <span className="max-sm:hidden">Preview</span>
          </button>
        </div>
        <div className="hidden items-center gap-0.5 rounded-full border border-ink/10 p-0.5 lg:flex" role="group" aria-label="Preview size">
          {DEVICES.map(({ id, label, icon: Icon }) => (
            <Button key={id} size="xs" variant={device === id ? 'primary' : 'quiet'} onClick={() => setDevice(id)} aria-label={label} title={label} aria-pressed={device === id}>
              <Icon className="size-4" />
            </Button>
          ))}
        </div>
        <Button size="sm" variant="line" onClick={() => setReplay((r) => r + 1)} aria-label="Replay opening" className="max-md:!hidden">
          <RotateCcw className="size-4" /> Replay
        </Button>
        {event.status === 'published' ? (
          <>
            <Button size="sm" variant="line" className="max-lg:!hidden" onClick={() => navigator.clipboard.writeText(liveUrl).then(() => toast.success('Link copied'))}>
              <Copy className="size-4" /> Copy link
            </Button>
            <ButtonLink size="sm" href={liveUrl} target="_blank" variant="primary">
              <ExternalLink className="size-4" /> <span className="hidden sm:inline">Open</span>
            </ButtonLink>
          </>
        ) : (
          <Button size="sm" onClick={() => openPanel('publish')}>
            Publish
          </Button>
        )}
      </header>

      {locked.length > 0 && (
        <div className="flex shrink-0 items-center justify-between gap-2 bg-marigold/15 px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm">
          <p className="min-w-0 truncate sm:whitespace-normal">
            <Lock className="mr-1 inline size-3.5" aria-hidden />
            Guests won’t see:{' '}
            {(['premium', 'royale'] as const)
              .map((t) => {
                const n = [...new Set(locked.filter((l) => l.tier === t).map((l) => (l.label in SECTION_INFO ? SECTION_INFO[l.label as SiteSectionType].label : l.label)))];
                return n.length ? `${n.join(', ')} (${TIER_NAME[t]})` : '';
              })
              .filter(Boolean)
              .join(' · ')}
          </p>
          <Button size="xs" variant="primary" onClick={onUpgrade} className="hit relative shrink-0">
            Upgrade
          </Button>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1">
        {/* Tool rail (desktop) */}
        <nav className="hidden w-[76px] shrink-0 flex-col gap-1 border-r border-ink/10 bg-surface p-2 lg:flex" aria-label="Builder tools">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = panelOpen && tab === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => (active ? setPanelOpen(false) : openPanel(id))}
                className="flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium text-ink-soft hover:bg-ink/[0.04] hover:text-ink aria-pressed:bg-ink/[0.07] aria-pressed:text-ink"
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Panel: side column on computers, bottom sheet on phones */}
        {panelOpen && (
          <>
            <button type="button" aria-label="Close panel" className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setPanelOpen(false)} />
            <aside className="fixed inset-x-0 bottom-0 z-40 flex max-h-[78svh] flex-col rounded-t-2xl border-t border-ink/10 bg-surface lg:static lg:z-auto lg:max-h-none lg:w-[380px] lg:shrink-0 lg:rounded-none lg:border-r lg:border-t-0">
              <div className="flex h-12 shrink-0 items-center justify-between border-b border-ink/10 pl-5 pr-2">
                <p className="font-semibold">{TABS.find((t) => t.id === tab)?.label}</p>
                <Button size="icon" variant="quiet" aria-label="Close panel" onClick={() => setPanelOpen(false)}>
                  <X className="size-4 lg:hidden" />
                  <PanelLeftClose className="size-4 max-lg:hidden" />
                </Button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">{panel}</div>
            </aside>
          </>
        )}

        {/* Canvas */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="order-2 shrink-0 border-t border-ink/10 bg-surface lg:order-1 lg:border-b lg:border-t-0">{toolbar}</div>
          <div className="order-1 min-h-0 flex-1 p-0 sm:p-4 lg:order-2 lg:p-6">
            <PreviewFrame
              data={previewData}
              doc={doc}
              replay={replay}
              scrollTo={scrollTo}
              device={device}
              editing={editing}
              sel={canvasSel?.key ?? null}
              section={canvasSel ? null : selected}
              photoMode={photoMode}
              typeReq={typeReq}
              handlers={handlers}
            />
          </div>
        </main>
      </div>

      {/* Phones: tool bar */}
      <nav className="flex shrink-0 border-t border-ink/10 bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Builder tools">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = panelOpen && tab === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => (active ? setPanelOpen(false) : openPanel(id))}
              className="flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-ink-soft aria-pressed:text-ink"
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </button>
          );
        })}
      </nav>

      <Dialog open={adding !== null} onClose={() => setAdding(null)} title="Add a section">
        <ul className="grid gap-2 p-1 sm:grid-cols-2">
          {SITE_SECTION_TYPES.filter((t) => t !== 'hero').map((t) => {
            const needs = SECTION_TIER[t];
            const used = doc.sections.some((s) => s.type === t);
            return (
              <li key={t}>
                <button type="button" onClick={() => add(t)} className="flex h-full w-full flex-col rounded-xl border border-ink/10 bg-ink/[0.03] p-3 text-left hover:border-ink/30">
                  <span className="flex items-center gap-1.5 font-medium">
                    {SECTION_INFO[t].label}
                    {!tierAtLeast(tier, needs) && <span className="rounded-lg bg-marigold/20 px-1.5 text-[10px] font-medium uppercase tracking-wide">{needs === 'royale' ? 'Royale' : 'Premium'}</span>}
                    {used && <span className="text-xs font-normal text-ink-soft">· added</span>}
                  </span>
                  <span className="text-sm text-ink-soft">{SECTION_INFO[t].help}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Dialog>

      <Dialog open={replacing && Boolean(slot)} onClose={() => setReplacing(false)} title="Replace photo">
        {/* Mounted only while open: the picker lists every photo. */}
        {replacing && slot && canvasSel && (
          <div className="flex flex-col gap-3 p-1">
            <p className="text-sm text-ink-soft">Upload a new photo or choose one of yours. Its crop and zoom start fresh; looks and frame stay.</p>
            <PhotoField
              label={replaceLabel}
              value={slot.value}
              ctx={ctx}
              onChange={(id) => {
                setDoc((d) => {
                  photoSlot(d, canvasSel.key, names)?.set(d, id);
                  // A new photo starts centred.
                  patchEdit(d, canvasSel.key, { fx: undefined, fy: undefined, zoom: undefined });
                });
                if (id) setReplacing(false);
              }}
            />
          </div>
        )}
      </Dialog>
    </div>
  );
}
