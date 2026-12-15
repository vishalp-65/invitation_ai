'use client';

import { FREE_PLAN, type EventDto, type RenderDto, type SiteSettingsDto } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Gift,
  Globe,
  Image as ImageIcon,
  Printer,
  RefreshCw,
  Share2,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { EventPhotos } from './event-photos';
import { useDesignPaidUses } from '@/features/editor/use-paid-allowance';
import { QrSettingsCard } from './qr-settings';
import { PhotoBgForEvent } from './photo-bg-settings';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button, ButtonLink } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/stats';
import { Dialog } from '@/components/ui/dialog';
import { ProtectedMedia } from '@/components/ui/protected-media';
import { api, ApiError } from '@/lib/api';
import { copyText } from '@/lib/copy-text';
import { qk, useCreateRender, useRenders } from '@/lib/hooks';
import { track } from '@/lib/track';
import { FamilyReview } from './family-review';
import { etaParts, renderEta, useReadyAlert } from './render-progress';
import { IconTile, Panel, StatusPill } from './panel-ui';

/** Labels: `share.f_<format>` and `share.f_<format>Help`. */
const FORMATS: Array<{ format: RenderDto['format']; icon: typeof ImageIcon; feature?: string }> = [
  { format: 'image', icon: ImageIcon },
  { format: 'video', icon: Film },
  { format: 'site_video', icon: Sparkles },
  { format: 'status_video', icon: Timer },
  { format: 'pdf', icon: FileText },
  { format: 'print_pdf', icon: Printer, feature: 'print_pdf' },
];

/**
 * Shares the actual file (not a link) — on Android this opens WhatsApp with the image attached.
 * The share sheet opens only shortly after a tap, so a video that took longer to fetch asks for
 * one more tap instead of doing nothing.
 */
async function shareFile(url: string, name: string, contentType: string, eventId: string, t: (key: 'fetching' | 'startFailed' | 'fullReady' | 'hubShareFile') => string) {
  track('share', { props: { kind: 'file', eventId } });
  const note = toast.loading(t('fetching'));
  const blob = await fetch(url)
    .then((r) => (r.ok ? r.blob() : null))
    .catch(() => null);
  if (!blob) return void toast.error(t('startFailed'), { id: note });
  toast.dismiss(note);
  const file = new File([blob], name, { type: contentType });
  if (navigator.canShare?.({ files: [file] })) {
    const closed = await navigator.share({ files: [file] }).then(
      () => true,
      (err: Error) => err.name !== 'NotAllowedError',
    );
    if (!closed)
      toast.success(t('fullReady'), {
        action: { label: t('hubShareFile'), onClick: () => void navigator.share({ files: [file] }).catch(() => undefined) },
        duration: 30_000,
      });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** `onOpen`: jump to the Print or Shagun tool, which open from the card and website tiles. */
export function SharePanel({ event, onUpgrade, onOpen }: { event: EventDto; onUpgrade: () => void; onOpen?: (tool: 'print' | 'gifts') => void }) {
  const qc = useQueryClient();
  const t = useTranslations('share');
  const { data: renders } = useRenders(event.id);
  const create = useCreateRender(event.id);
  const site = useQuery({
    queryKey: qk.site(event.id),
    queryFn: () => api<SiteSettingsDto>(`/events/${event.id}/site`),
  });
  const siteUrl =
    site.data?.vanityUrl ??
    site.data?.shortUrl ??
    (typeof window !== 'undefined' ? `${window.location.origin}/i/${event.slug}` : '');
  const live = event.status === 'published';
  const [copied, setCopied] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [viewing, setViewing] = useState<RenderDto | null>(null);

  // Free plan: how many of the account's watermarked images / videos are used (paid invitations skip it).
  const paid = event.features.includes('image_hd') && event.features.includes('video_hd');
  const designPaid = useDesignPaidUses(event, event.design);
  // The card uses premium stickers, fonts, effects or extra photos/pages: say so before Share, not after.
  // Judged like the API (against the template the design started from), not the editor's tags.
  const premiumLocked = !paid && designPaid.paid;
  const usage = useQuery({
    queryKey: ['free-usage'],
    queryFn: () =>
      api<{
        images: { used: number; max: number };
        videos: { used: number; max: number; redos: number };
      }>('/renders/free-usage'),
    enabled: !paid,
    staleTime: 30_000,
  });

  async function make(format: RenderDto['format']): Promise<RenderDto | null> {
    try {
      const r = await create.mutateAsync(format);
      void qc.invalidateQueries({ queryKey: ['free-usage'] });
      return r;
    } catch (err) {
      // The API says why (e.g. the free plan's images are used up); show it next to the upgrade.
      if (err instanceof ApiError && err.requiredFeature) {
        toast.error(err.message);
        onUpgrade();
      } else toast.error(err instanceof ApiError ? err.message : t('startFailed'));
      return null;
    }
  }

  const copy = () =>
    copyText(siteUrl).then((ok) => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });

  async function publish() {
    setPublishing(true);
    try {
      const e = await api<EventDto>(`/events/${event.id}/publish`, { method: 'POST' });
      qc.setQueryData(qk.event(event.id), e);
      toast.success(t('published'));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t('publishFailed'));
    } finally {
      setPublishing(false);
    }
  }

  const img = renders?.find((x) => x.format === 'image');
  const vid = renders
    ?.filter((x) => x.format === 'video' || x.format === 'site_video')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  // Nothing is remade by itself after edits: an out-of-date file shows as such and is remade
  // (in full quality) only when the user shares or downloads it again.
  const stateOf = (r?: RenderDto) =>
    !r || r.status === 'failed'
      ? 'none'
      : r.status === 'queued' || r.status === 'processing'
        ? 'busy'
        : r.stale
          ? 'stale'
          : 'ready';
  const statusText = (r?: RenderDto) => {
    const s = stateOf(r);
    return s === 'ready'
      ? t('hubReady')
      : s === 'busy'
        ? t('hubMaking')
        : s === 'stale'
          ? t('outdated')
          : t('hubOnShare');
  };
  /** Makes the full file, then offers to share it once ready (a share sheet needs a tap). */
  const makeThenShare = async (format: RenderDto['format']) => {
    const r = await make(format);
    if (!r) return;
    if (r.status === 'completed') return void shareOut(r);
    toast(t('makingFull'));
    waiting.current.add(r.id);
  };

  useReadyAlert(renders, t('readyTitle'));

  // Files asked for by Share that were still being made: offer to send each once it is ready
  // (the browser opens the share sheet only from a tap, so it cannot send it by itself).
  const waiting = useRef(new Set<string>());
  useEffect(() => {
    for (const r of [img, vid]) {
      if (!r || !waiting.current.has(r.id) || (r.status !== 'completed' && r.status !== 'failed'))
        continue;
      waiting.current.delete(r.id);
      if (r.status === 'failed') toast.error(r.error ?? t('failed'));
      else
        toast.success(t('fullReady'), {
          action: { label: t('hubShareFile'), onClick: () => void shareOut(r) },
          duration: 15_000,
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- shareOut is recreated each render
  }, [img, vid]);
  const shareOut = async (r0: RenderDto) => {
    // A preview is never sent: sharing makes (or reuses) the full-quality file first.
    const r = r0.preview || r0.stale ? await make(r0.format) : r0;
    if (r && r.status !== 'completed') {
      toast(r0.preview ? t('makingFull') : t('updating'));
      waiting.current.add(r.id);
      return;
    }
    const o = r?.outputs[0];
    if (!r) return;
    if (!o) return;
    const ext = o.contentType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'bin';
    void shareFile(o.url, `${event.slug}-${r.format}.${ext}`, o.contentType, event.id, t);
  };

  return (
    <div className="flex flex-col gap-6">
      <UpgradeNudge
        key={event.id}
        eventId={event.id}
        visitors={live && site.data?.tier === 'free' ? site.data.visitors : null}
        views={paid ? 0 : event.viewCount}
        canPay={event.access === 'owner' || event.access === 'editor'}
        onUpgrade={onUpgrade}
      />
      {/* ---------------- The three outputs: one place for image, video and website ---------------- */}
      <section aria-labelledby="hub-h">
        <h2 id="hub-h" className="text-xl">
          {t('hubTitle')}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">{t('hubBody')}</p>
        {premiumLocked && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-soft">
            <Crown className="mt-px size-3.5 shrink-0 text-gold-deep" aria-hidden />
            <span>
              {t('premiumDesign')}{' '}
              <button type="button" onClick={onUpgrade} className="font-semibold text-ink underline underline-offset-4">
                {t('premiumDesignUnlock')}
              </button>
            </span>
          </p>
        )}
        {usage.data && (
          <p className="mt-2 text-xs text-ink-soft">
            {t('freeUsage', {
              images: usage.data.images.used,
              maxImages: usage.data.images.max,
              videos: usage.data.videos.used,
              maxVideos: usage.data.videos.max,
            })}{' '}
            <button
              type="button"
              onClick={onUpgrade}
              className="font-semibold text-ink underline underline-offset-4"
            >
              {t('freeUsageUpgrade')}
            </button>
          </p>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <OutputTile
            icon={ImageIcon}
            title={t('hubImage')}
            help={t('hubImageHelp')}
            status={statusText(img)}
            tone={stateOf(img) === 'ready' ? 'leaf' : 'muted'}
            thumb={img?.status === 'completed' ? img.outputs[0]?.url : undefined}
            badge={img?.preview && img.status === 'completed' ? t('previewBadge') : undefined}
            extra={
              onOpen && event.access !== 'viewer' && event.access !== 'guests' ? (
                <TileLink icon={Printer} onClick={() => onOpen('print')}>
                  {t('hubPrint')}
                </TileLink>
              ) : undefined
            }
          >
            {img?.status === 'completed' ? (
              <div className="flex gap-2">
                <Button size="sm" className="flex-1" onClick={() => void shareOut(img)}>
                  <Share2 className="size-4" /> {t('hubShareFile')}
                </Button>
                <Button
                  size="sm"
                  variant="line"
                  onClick={() => setViewing(img)}
                  aria-label={t('previewView')}
                >
                  <Eye className="size-4" />
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                className="w-full"
                variant="line"
                loading={
                  stateOf(img) === 'busy' || (create.isPending && create.variables === 'image')
                }
                onClick={() => void makeThenShare('image')}
              >
                {t('hubMakeImage')}
              </Button>
            )}
          </OutputTile>
          <OutputTile
            icon={Film}
            title={t('hubVideo')}
            help={t('hubVideoHelp')}
            status={statusText(vid)}
            tone={stateOf(vid) === 'ready' ? 'leaf' : 'muted'}
            badge={vid?.preview && vid.status === 'completed' ? t('previewBadge') : undefined}
          >
            {vid?.status === 'completed' ? (
              <div className="flex gap-2">
                <Button size="sm" className="flex-1" onClick={() => void shareOut(vid)}>
                  <Share2 className="size-4" /> {t('hubShareFile')}
                </Button>
                <Button
                  size="sm"
                  variant="line"
                  onClick={() => setViewing(vid)}
                  aria-label={t('previewView')}
                >
                  <Eye className="size-4" />
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                className="w-full"
                variant="line"
                loading={
                  stateOf(vid) === 'busy' || (create.isPending && create.variables === 'video')
                }
                onClick={() => void makeThenShare('video')}
              >
                {t('hubMakeVideo')}
              </Button>
            )}
          </OutputTile>
          <OutputTile
            icon={Globe}
            title={t('hubSite')}
            help={t('hubSiteHelp')}
            status={live ? t('hubLive') : t('hubDraft')}
            tone={live ? 'leaf' : 'muted'}
            extra={
              onOpen ? (
                <TileLink icon={Gift} onClick={() => onOpen('gifts')}>
                  {t('hubGifts')}
                </TileLink>
              ) : undefined
            }
          >
            <div className="flex flex-wrap gap-2">
              <ButtonLink
                size="sm"
                href={`/builder/${event.id}`}
                className="flex-1"
                variant={live ? 'line' : 'primary'}
              >
                {site.data && !site.data.isDefault ? t('hubEditSite') : t('hubDesignSite')}
              </ButtonLink>
              {live && (
                <ButtonLink
                  size="sm"
                  href={siteUrl}
                  target="_blank"
                  rel="noopener"
                  variant="line"
                  aria-label={t('hubOpenSite')}
                >
                  <ExternalLink className="size-4" />
                </ButtonLink>
              )}
            </div>
            {/* Free websites open in full for the first FREE_PLAN.siteVisitors people. */}
            {live && site.data?.tier === 'free' && (
              <p
                className={`mt-2 text-xs ${site.data.visitors >= FREE_PLAN.siteVisitors ? 'font-semibold text-sindoor' : 'text-ink-soft'}`}
              >
                {site.data.visitors >= FREE_PLAN.siteVisitors
                  ? t('siteVisitorsFull', { max: FREE_PLAN.siteVisitors })
                  : t('siteVisitors', { n: site.data.visitors, max: FREE_PLAN.siteVisitors })}{' '}
                <button
                  type="button"
                  onClick={onUpgrade}
                  className="font-semibold text-ink underline underline-offset-4"
                >
                  {t('freeUsageUpgrade')}
                </button>
              </p>
            )}
          </OutputTile>
        </div>
      </section>

      {/* Before it goes to guests: family check the names and dates (owner and editors only). */}
      {(event.access === 'owner' || event.access === 'editor') && (
        <div id="family-review" className="scroll-mt-24">
          <FamilyReview event={event} />
        </div>
      )}

      {/* Photos and the corner QR feed all three outputs. */}
      <div className="grid gap-4 lg:grid-cols-2">
        <EventPhotos event={event} onUpgrade={onUpgrade} />
        <QrSettingsCard event={event} />
        <PhotoBgForEvent event={event} />
      </div>

      {/* ---------------- The link ---------------- */}
      <Panel title={t('siteTitle')} description={live ? t('siteLive') : t('siteDraft')}>
        {live ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 rounded-xl border border-ink/10 bg-ink/[0.03] p-1.5 pl-3.5">
              <Globe className="size-4 shrink-0 text-ink-soft" aria-hidden />
              <span
                className="min-w-0 flex-1 truncate text-[0.9375rem] font-medium"
                title={siteUrl}
              >
                {siteUrl.replace(/^https?:\/\//, '')}
              </span>
              <Button size="sm" variant="line" onClick={copy} aria-label={t('copyLink')}>
                {copied ? <Check className="size-4 text-leaf" /> : <Copy className="size-4" />}
                <span className="max-sm:hidden">{copied ? t('copied') : t('copy')}</span>
              </Button>
            </div>
            {/* Sharing on WhatsApp sits in the page header; here: open the page as guests see it. */}
            <ButtonLink href={siteUrl} target="_blank" variant="line" className="self-start">
              <ExternalLink className="size-4" aria-hidden />
              {t('open')}
            </ButtonLink>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-ink/20 p-4 sm:flex-row sm:items-center sm:justify-between">
            <StatusPill tone="muted">{t('notPublished')}</StatusPill>
            <Button onClick={() => void publish()} loading={publishing}>
              {t('publish')}
            </Button>
          </div>
        )}
      </Panel>

      {/* ---------------- Files ---------------- */}
      <Panel title={t('hubMore')} description={t('filesBody')} bodyClassName="!px-0 !pb-0">
        <ul className="divide-y divide-ink/10 border-t border-ink/10">
          {FORMATS.map(({ format, icon, feature }) => {
            const label = t(`f_${format}`);
            const help = t(`f_${format}Help`);
            // Previews are for looking at in the app, not files: this list only offers full files.
            const r = renders?.find((x) => x.format === format && !x.preview);
            const locked = feature && !event.features.includes(feature);
            const busy = r && (r.status === 'queued' || r.status === 'processing');
            const done = r?.status === 'completed';
            return (
              <li key={format} className="flex flex-col gap-3 px-5 py-4 sm:px-6">
                <div className="flex items-start gap-3.5">
                  <IconTile icon={icon} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[1.0625rem]">{label}</h3>
                      {done && <StatusPill tone="leaf">{t('ready')}</StatusPill>}
                      {r?.watermark && done && (
                        <StatusPill tone="muted">{t('watermark')}</StatusPill>
                      )}
                      {r?.stale && done && <StatusPill tone="gold">{t('outdated')}</StatusPill>}
                      {locked && <StatusPill tone="gold">{t('paid')}</StatusPill>}
                    </div>
                    <p className="mt-0.5 text-sm text-ink-soft">{help}</p>
                  </div>
                  <div className="hidden shrink-0 sm:block">
                    <Action
                      locked={Boolean(locked)}
                      done={done}
                      busy={Boolean(busy)}
                      pending={create.isPending && create.variables === format}
                      label={label}
                      onUpgrade={onUpgrade}
                      onMake={() => make(format)}
                    />
                  </div>
                </div>

                {busy && (
                  <div aria-live="polite" className="sm:pl-[3.375rem]">
                    <ProgressBar value={Math.max(r.progress, 5)} label={label} />
                    <p className="mt-1.5 text-xs text-ink-soft">
                      {r.status === 'queued'
                        ? t('waiting')
                        : (() => {
                            const eta = renderEta(r) ?? r.etaSec ?? null;
                            return eta === null ? t('making', { progress: r.progress }) : t('makingEta', { progress: r.progress, ...etaParts(eta) });
                          })()}
                    </p>
                  </div>
                )}
                {r?.status === 'failed' && (
                  <p className="text-sm text-sindoor sm:pl-[3.375rem]">{r.error ?? t('failed')}</p>
                )}

                {done && (
                  <div className="flex flex-wrap items-center gap-2 sm:pl-[3.375rem]">
                    {r.outputs.map((o, i) => {
                      const ext = o.contentType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'bin';
                      const name = `${event.slug}-${format}${r.outputs.length > 1 ? `-${i + 1}` : ''}.${ext}`;
                      return (
                        <span
                          key={o.url}
                          className="inline-flex overflow-hidden rounded-lg border border-ink/10"
                        >
                          <button
                            type="button"
                            onClick={() => void shareFile(o.url, name, o.contentType, event.id, t)}
                            className="inline-flex h-8 items-center gap-1.5 px-3 text-[0.8125rem] font-medium hover:bg-ink/[0.04]"
                          >
                            <Share2 className="size-3.5" aria-hidden />
                            {r.outputs.length > 1 ? t('page', { n: i + 1 }) : t('share')}
                          </button>
                          <a
                            href={o.url}
                            download={name}
                            className="grid w-8 place-items-center border-l border-ink/10 hover:bg-ink/[0.04]"
                            aria-label={t('download', { name })}
                          >
                            <Download className="size-3.5" />
                          </a>
                        </span>
                      );
                    })}
                    {r.watermark && (
                      <button
                        type="button"
                        onClick={onUpgrade}
                        className="text-[0.8125rem] font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {t('removeWatermark')}
                      </button>
                    )}
                  </div>
                )}

                <div className="sm:hidden">
                  <Action
                    locked={Boolean(locked)}
                    done={done}
                    busy={Boolean(busy)}
                    pending={create.isPending && create.variables === format}
                    label={label}
                    onUpgrade={onUpgrade}
                    onMake={() => make(format)}
                    full
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Dialog
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.format === 'image' ? t('hubImage') : t('hubVideo')}
      >
        {viewing?.outputs[0] && (
          <div className="flex flex-col items-center gap-3">
            <ProtectedMedia
              key={viewing.id}
              src={viewing.outputs[0].url}
              kind={viewing.outputs[0].contentType.startsWith('video/') ? 'video' : 'image'}
              className="aspect-[9/16] w-full max-w-[300px] rounded-[12px] border border-ink/10 bg-ink/[0.03]"
            />
            {viewing.preview && (
              <p className="text-center text-xs text-ink-soft">{t('previewNote')}</p>
            )}
            <Button
              className="w-full"
              onClick={() => {
                const r = viewing;
                setViewing(null);
                void shareOut(r);
              }}
            >
              <Share2 className="size-4" /> {t('hubShareFile')}
            </Button>
          </div>
        )}
      </Dialog>
    </div>
  );
}

function Action({
  locked,
  done,
  busy,
  pending,
  label,
  onUpgrade,
  onMake,
  full,
}: {
  locked: boolean;
  done: boolean;
  busy: boolean;
  pending: boolean;
  label: string;
  onUpgrade: () => void;
  onMake: () => void;
  full?: boolean;
}) {
  const t = useTranslations('share');
  if (locked)
    return (
      <Button size="sm" variant="line" onClick={onUpgrade} className={full ? 'w-full' : undefined}>
        <Crown className="size-4 text-gold" aria-hidden />
        {t('unlock')}
      </Button>
    );
  return (
    <Button
      size="sm"
      variant="line"
      onClick={onMake}
      loading={pending}
      disabled={busy}
      className={full ? 'w-full' : undefined}
      aria-label={`${done ? t('makeAgain') : t('make')}: ${label}`}
    >
      {done ? <RefreshCw className="size-4" aria-hidden /> : null}
      {done ? t('makeAgain') : t('make')}
    </Button>
  );
}

/** One of the three outputs: what it is, whether it is ready, and the one thing to do next. */
function OutputTile({
  icon: Icon,
  title,
  help,
  status,
  tone,
  thumb,
  badge,
  extra,
  children,
}: {
  icon: typeof ImageIcon;
  title: string;
  help: string;
  status: string;
  tone: 'leaf' | 'muted';
  thumb?: string;
  /** e.g. "Preview": what is ready is only the in-app preview, not the full file yet. */
  badge?: string;
  /** A quieter follow-on tool under the main action (Print, Shagun). */
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-[var(--radius-card)] border border-ink/10 bg-surface p-4">
      <div className="flex items-start gap-3">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumb}
            alt=""
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="pointer-events-none size-10 shrink-0 select-none rounded-[8px] border border-ink/10 object-cover"
            loading="lazy"
          />
        ) : (
          <IconTile icon={Icon} />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="flex min-h-10 items-center text-base leading-tight">{title}</h3>
        </div>
      </div>
      {/* Own row: beside the icon a longer status ran past the edge of a narrow tile. */}
      <div className="flex flex-wrap gap-1">
        <StatusPill tone={tone}>{status}</StatusPill>
        {badge && <StatusPill tone="muted">{badge}</StatusPill>}
      </div>
      <p className="flex-1 text-sm text-ink-soft">{help}</p>
      {children}
      {extra}
    </div>
  );
}

/** A quiet text button under a tile's main action. */
function TileLink({ icon: Icon, onClick, children }: { icon: typeof ImageIcon; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 self-start text-sm text-ink-soft underline-offset-4 transition-colors hover:text-ink hover:underline"
    >
      <Icon className="size-4" aria-hidden />
      {children}
    </button>
  );
}

/**
 * One upgrade prompt at the moment it matters, not a permanent sales banner: when a free website
 * nears its visitor limit, or once guests are opening an invitation that still has a watermark.
 * Dismissed per invitation (comes back only when the website is about to be full).
 */
function UpgradeNudge({ eventId, visitors, views, canPay, onUpgrade }: { eventId: string; visitors: number | null; views: number; canPay: boolean; onUpgrade: () => void }) {
  const t = useTranslations('share');
  const key = `noyta:nudge:${eventId}`;
  const [hidden, setHidden] = useState(() => typeof localStorage !== 'undefined' && localStorage.getItem(key) === '1');
  if (!canPay) return null;
  const full = visitors !== null && visitors >= FREE_PLAN.siteVisitors;
  const near = visitors !== null && visitors >= FREE_PLAN.siteVisitorsWarnAt;
  const opened = views >= 5;
  if (!near && (!opened || hidden)) return null;
  const text = near
    ? full
      ? t('nudgeSiteFull', { max: FREE_PLAN.siteVisitors })
      : t('nudgeSiteNear', { n: visitors, max: FREE_PLAN.siteVisitors })
    : t('nudgeOpened', { n: views });
  return (
    <div role="status" className={`flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border px-4 py-3 ${full ? 'border-sindoor/40 bg-sindoor/[0.06]' : 'border-gold/40 bg-gold/[0.06]'}`}>
      <Crown className="size-4 shrink-0 text-gold" aria-hidden />
      <p className="min-w-0 flex-1 text-sm">{text}</p>
      <Button
        size="sm"
        onClick={() => {
          track('upgrade_nudge', { props: { reason: full ? 'site_full' : near ? 'site_near' : 'opened' } });
          onUpgrade();
        }}
      >
        {t('nudgeCta')}
      </Button>
      {!near && (
        <button
          type="button"
          onClick={() => {
            setHidden(true);
            try {
              localStorage.setItem(key, '1');
            } catch {
              /* private mode */
            }
          }}
          className="grid size-8 place-items-center rounded-full text-ink-soft hover:bg-ink/[0.06] hover:text-ink"
          aria-label={t('nudgeDismiss')}
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
