'use client';

import { TrackPreview, useMusicLibrary } from '@/components/ui/track-preview';
import {
  LANGUAGES,
  templateSupportsEvent,
  type EventContent,
  type EventDto,
  type LanguageCode,
  type MediaAssetDto,
  type UpdateEventInput,
} from '@cardai/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ImagePlus, Languages, Sparkles, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import { qk } from '@/lib/hooks';
import { useTemplates } from '@/lib/template-hooks';
import { useEventMedia } from './use-event-props';
import { failureSummary, uploadPhotos } from '@/lib/upload';
import { CardDetailsPanel } from './card-details-panel';
import { EventDesignPreview } from './design-preview';
import { Panel, StatusPill, ToggleRow } from './panel-ui';

/**
 * `trying` / `onTry`: a design picked here is first only shown (the page's preview follows it, as a
 * watermarked demo); it is saved, and the link preview's cover remade, only on "Save design".
 */
export function EditPanel({
  event,
  onUpgrade,
  trying,
  onTry,
}: {
  event: EventDto;
  onUpgrade: () => void;
  trying?: string;
  onTry: (templateId?: string) => void;
}) {
  const qc = useQueryClient();
  const t = useTranslations('edit');
  const [content, setContent] = useState<EventContent>(event.content);
  const [title, setTitle] = useState(event.title);
  const { data: templates } = useTemplates(event.type);
  const { data: media } = useEventMedia(event.id);
  const { data: music } = useMusicLibrary();
  const fileRef = useRef<HTMLInputElement>(null);
  const [aiBusy, setAiBusy] = useState<string | null>(null);

  useEffect(() => {
    setContent(event.content);
    setTitle(event.title);
  }, [event.content, event.title]);

  /**
   * After a save, the WhatsApp link preview's small cover follows the saved invitation. Image and
   * video files are not remade here: that happens only when the user shares or downloads them.
   */
  const refreshCover = () =>
    void api('/renders', {
      method: 'POST',
      json: { eventId: event.id, format: 'image', auto: true },
    })
      .then(() => qc.invalidateQueries({ queryKey: qk.renders(event.id) }))
      .catch(() => undefined);

  const save = useMutation({
    mutationFn: (patch: UpdateEventInput) =>
      api<EventDto>(`/events/${event.id}`, { method: 'PATCH', json: patch }),
    onSuccess: (updated, patch) => {
      qc.setQueryData(qk.event(event.id), updated);
      toast.success(t('saved'));
      if (changesCover(patch)) refreshCover();
    },
    onError: (err) =>
      err instanceof ApiError && err.requiredFeature
        ? onUpgrade()
        : toast.error((err as Error).message),
  });

  const saveDesign = useMutation({
    mutationFn: (templateId: string) =>
      api<EventDto>(`/events/${event.id}`, { method: 'PATCH', json: { templateId } }),
    onSuccess: (updated) => {
      qc.setQueryData(qk.event(event.id), updated);
      onTry(undefined);
      toast.success(t('designSaved'));
      refreshCover();
    },
    onError: (err) =>
      err instanceof ApiError && err.requiredFeature
        ? onUpgrade()
        : toast.error((err as Error).message),
  });
  const shown = trying ?? event.templateId;
  const tryingTpl = trying ? templates?.find((x) => x.id === trying) : undefined;

  const refreshMedia = () => qc.invalidateQueries({ queryKey: qk.media(event.id) });

  async function onPhotos(files: File[]) {
    if (!files.length) return;
    try {
      const { done, failed } = await uploadPhotos(event.id, files.slice(0, 6));
      if (failed.length) toast.error(failureSummary(failed));
      if (!done.length) return;
      await refreshMedia();
      save.mutate({
        settings: {
          photoAssetIds: [...event.settings.photoAssetIds, ...done.map((u) => u.id)].slice(0, 6),
        },
      });
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function aiImage(kind: 'background' | 'caricature', sourceAssetId?: string) {
    setAiBusy(kind);
    try {
      const asset = await api<MediaAssetDto>('/ai/images', {
        method: 'POST',
        json: { eventId: event.id, kind, sourceAssetId },
      });
      await refreshMedia();
      save.mutate(
        kind === 'background'
          ? { settings: { backgroundAssetId: asset.id } }
          : {
              settings: { photoAssetIds: [asset.id, ...event.settings.photoAssetIds].slice(0, 6) },
            },
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t('aiBusy'));
    } finally {
      setAiBusy(null);
    }
  }

  async function aiClip() {
    if (!event.credits.ai_clip) return onUpgrade();
    setAiBusy('clip');
    try {
      await api('/ai/clips', {
        method: 'POST',
        json: { eventId: event.id, firstFrameAssetId: event.settings.backgroundAssetId },
      });
      toast.success(t('clipStarted'));
      await qc.invalidateQueries({ queryKey: qk.event(event.id) });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t('startFailed'));
    } finally {
      setAiBusy(null);
    }
  }

  async function translate(target: LanguageCode) {
    setAiBusy('translate');
    try {
      // The saved words are what gets translated, and the result replaces what is on screen.
      // (A save that fails says why itself.)
      if (dirty && !(await save.mutateAsync(words()).catch(() => null))) return;
      const translated = await api<EventContent>('/ai/translate', {
        method: 'POST',
        json: { eventId: event.id, targetLanguage: target },
      });
      save.mutate({ content: translated, language: target });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t('translateFailed'));
    } finally {
      setAiBusy(null);
    }
  }

  const photos = event.settings.photoAssetIds
    .map((id) => media?.find((m) => m.id === id))
    .filter(Boolean) as MediaAssetDto[];
  const background = media?.find((m) => m.id === event.settings.backgroundAssetId);
  const set = (patch: Partial<EventContent>) => setContent((c) => ({ ...c, ...patch }));
  const dirty = title !== event.title || JSON.stringify(content) !== JSON.stringify(event.content);
  const words = (): UpdateEventInput => ({
    title,
    content: { ...content, familyLines: content.familyLines.map((l) => l.trim()).filter(Boolean) },
  });
  const live = event.status === 'published';

  return (
    <div className="flex flex-col gap-6">
      {/* ---------------- Words ---------------- */}
      <Panel
        title={t('wordsTitle')}
        description={t('wordsBody')}
        footer={
          <>
            <Button
              onClick={() =>
                save.mutate(words())
              }
              loading={save.isPending}
              disabled={!dirty}
            >
              {t('save')}
            </Button>
            <span className="text-sm text-ink-soft" role="status">
              {dirty ? t('unsaved') : t('allSaved')}
            </span>
            <label className="ml-auto flex items-center gap-2 text-sm text-ink-soft">
              <Languages className="size-4" aria-hidden />
              <span className="max-sm:sr-only">{t('translateTo')}</span>
              <Select
                className="h-9 w-auto text-sm"
                value=""
                disabled={aiBusy === 'translate'}
                onChange={(e) => e.target.value && translate(e.target.value as LanguageCode)}
                aria-label={t('translateAria')}
              >
                <option value="">{aiBusy === 'translate' ? t('translating') : t('choose')}</option>
                {LANGUAGES.filter((l) => l.code !== event.language).map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName}
                  </option>
                ))}
              </Select>
            </label>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label={t('title')} hint={t('titleHint')}>
            {(id, d) => (
              <Input
                id={id}
                aria-describedby={d}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2" lang={event.language}>
            <Field label={t('blessing')}>
              {(id) => (
                <Input
                  id={id}
                  value={content.invocation ?? ''}
                  onChange={(e) => set({ invocation: e.target.value })}
                />
              )}
            </Field>
            <Field label={t('heading')}>
              {(id) => (
                <Input
                  id={id}
                  value={content.headline}
                  onChange={(e) => set({ headline: e.target.value })}
                />
              )}
            </Field>
            {content.primaryNames.map((n, i) => (
              <Field
                key={i}
                label={content.primaryNames.length > 1 ? t('nameN', { n: i + 1 }) : t('name')}
              >
                {(id) => (
                  <Input
                    id={id}
                    value={n}
                    onChange={(e) =>
                      set({
                        primaryNames: content.primaryNames.map((x, j) =>
                          j === i ? e.target.value : x,
                        ),
                      })
                    }
                  />
                )}
              </Field>
            ))}
          </div>
          <div className="flex flex-col gap-4" lang={event.language}>
            <Field label={t('hostLine')}>
              {(id) => (
                <Textarea
                  id={id}
                  rows={2}
                  value={content.hostLine ?? ''}
                  onChange={(e) => set({ hostLine: e.target.value })}
                />
              )}
            </Field>
            <Field label={t('message')}>
              {(id) => (
                <Textarea
                  id={id}
                  rows={3}
                  value={content.message ?? ''}
                  onChange={(e) => set({ message: e.target.value })}
                />
              )}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('family')} hint={t('familyHint')}>
                {(id, d) => (
                  <Textarea
                    id={id}
                    aria-describedby={d}
                    rows={4}
                    value={content.familyLines.join('\n')}
                    onChange={(e) => set({ familyLines: e.target.value.split('\n').slice(0, 16) })}
                  />
                )}
              </Field>
              <Field label={t('closing')}>
                {(id) => (
                  <Textarea
                    id={id}
                    rows={4}
                    value={content.closing ?? ''}
                    onChange={(e) => set({ closing: e.target.value })}
                  />
                )}
              </Field>
            </div>
          </div>
        </div>
      </Panel>

      {/* ---------------- Functions, pages, RSVP on the card ---------------- */}
      <Panel>
        <CardDetailsPanel event={event} onUpgrade={onUpgrade} />
      </Panel>

      {/* ---------------- Design ---------------- */}
      <Panel title={t('designTitle')} description={t('designBodyTry')} bodyClassName="!px-0">
        <ul className="flex snap-x gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:thin] sm:px-6">
          {templates
            ?.filter((tpl) => templateSupportsEvent(tpl, event.type))
            .map((tpl) => {
              const on = tpl.id === shown;
              return (
                <li key={tpl.id} className="w-28 shrink-0 snap-start">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => onTry(tpl.id === event.templateId ? undefined : tpl.id)}
                    className="group block w-full text-left"
                  >
                    <span
                      className={`relative block aspect-[9/16] overflow-hidden rounded-lg border transition-[border-color,box-shadow] ${on ? 'border-primary ring-2 ring-primary ring-offset-2 ring-offset-surface' : 'border-ink/10 group-hover:border-ink/30'}`}
                    >
                      <DesignThumb id={tpl.id} fallback={tpl.theme.palette.background} />
                      {on && (
                        <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-primary text-on-primary">
                          <Check className="size-3.5" strokeWidth={3} aria-hidden />
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 block truncate text-[0.8125rem] font-medium">
                      {tpl.name}
                    </span>
                  </button>
                </li>
              );
            })}
        </ul>
        {trying && (
          <div className="mx-5 mt-4 flex flex-col gap-3 rounded-[var(--radius-control)] rounded-[var(--radius-card)] border border-ink/10 bg-surface p-3 sm:mx-6">
            {/* Phones: the page preview sits above the tabs, so show the design being tried right here. */}
            <div className="mx-auto w-40 lg:hidden">
              <EventDesignPreview event={event} mode="card" templateId={trying} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 text-sm text-ink-soft">
                {t('tryingDesign', { name: tryingTpl?.name ?? '' })}
              </p>
              <Button
                size="sm"
                variant="line"
                onClick={() => onTry(undefined)}
                disabled={saveDesign.isPending}
              >
                {t('cancel')}
              </Button>
              <Button
                size="sm"
                onClick={() => saveDesign.mutate(trying)}
                loading={saveDesign.isPending}
              >
                {t('saveDesign')}
              </Button>
            </div>
          </div>
        )}
      </Panel>

      {/* ---------------- Photos & AI ---------------- */}
      <Panel title={t('photosTitle')} description={t('photosBody')}>
        <div className="flex flex-wrap gap-3">
          {photos.map((p) => (
            <div key={p.id} className="flex w-24 flex-col gap-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- user uploads on our CDN */}
              <img
                src={p.thumbUrl ?? p.url}
                alt=""
                className="size-24 rounded-lg border border-ink/10 object-cover"
              />
              <button
                type="button"
                className="text-xs font-medium text-primary [overflow-wrap:anywhere] disabled:opacity-50"
                onClick={() => aiImage('caricature', p.id)}
                disabled={Boolean(aiBusy)}
              >
                {aiBusy === 'caricature' ? t('drawing') : t('caricature')}
              </button>
            </div>
          ))}
          {photos.length < 6 && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex size-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-ink/25 px-1 text-xs font-medium text-ink-soft transition-colors [overflow-wrap:anywhere] hover:border-primary hover:bg-ink/[0.04] hover:text-primary"
            >
              <ImagePlus className="size-5" aria-hidden />
              {t('addPhotos')}
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={(e) => (void onPhotos([...(e.target.files ?? [])]), (e.target.value = ''))}
          />
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-2">
          <div className="flex flex-col rounded-xl border border-ink/10 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[1.0625rem]">{t('bgTitle')}</h3>
              {background && <StatusPill tone="leaf">{t('inUse')}</StatusPill>}
            </div>
            <p className="mt-1 text-sm text-ink-soft">{t('bgBody')}</p>
            {background && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={background.url}
                alt={t('bgAlt')}
                className="mt-3 h-32 w-full rounded-lg object-cover"
              />
            )}
            <div className="mt-auto flex gap-2 pt-4">
              <Button
                size="sm"
                variant="line"
                onClick={() => aiImage('background')}
                loading={aiBusy === 'background'}
              >
                <Sparkles className="size-4 text-gold" aria-hidden />
                {background ? t('paintAnother') : t('paint')}
              </Button>
              {background && (
                <Button
                  size="sm"
                  variant="quiet"
                  onClick={() => save.mutate({ settings: { backgroundAssetId: null } })}
                >
                  <Trash2 className="size-4" aria-hidden />
                  {t('remove')}
                </Button>
              )}
            </div>
          </div>
          <div className="flex flex-col rounded-xl border border-ink/10 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[1.0625rem]">{t('clipTitle')}</h3>
              {event.settings.aiClipAssetId ? (
                <StatusPill tone="leaf">{t('added')}</StatusPill>
              ) : (
                !event.credits.ai_clip && <StatusPill tone="gold">{t('paid')}</StatusPill>
              )}
            </div>
            <p className="mt-1 text-sm text-ink-soft">{t('clipBody')}</p>
            <div className="mt-auto pt-4">
              <Button size="sm" variant="line" onClick={aiClip} loading={aiBusy === 'clip'}>
                <Sparkles className="size-4 text-gold" aria-hidden />
                {event.credits.ai_clip
                  ? t('createIntro', { credits: event.credits.ai_clip })
                  : t('unlockIntro')}
              </Button>
            </div>
          </div>
        </div>
      </Panel>

      {/* ---------------- Music & website ---------------- */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={t('musicTitle')} description={t('musicBody')}>
          <div className="flex items-center gap-2">
            <Select
              aria-label={t('musicAria')}
              value={event.settings.musicTrackId ?? ''}
              onChange={(e) => save.mutate({ settings: { musicTrackId: e.target.value || null } })}
            >
              <option value="">{t('noMusic')}</option>
              {music?.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.mood})
                </option>
              ))}
            </Select>
            <TrackPreview url={music?.find((m) => m.id === event.settings.musicTrackId)?.url} />
          </div>
        </Panel>
        <Panel
          title={t('siteTitle')}
          bodyClassName="!pt-1"
          footer={
            <>
              <StatusPill tone={live ? 'leaf' : 'muted'}>
                {live ? t('live') : t('notPublished')}
              </StatusPill>
              <Button
                variant={live ? 'line' : 'primary'}
                size="sm"
                className="ml-auto"
                onClick={() =>
                  api<EventDto>(`/events/${event.id}/${live ? 'unpublish' : 'publish'}`, {
                    method: 'POST',
                  }).then((e) => qc.setQueryData(qk.event(event.id), e))
                }
              >
                {live ? t('unpublish') : t('publish')}
              </Button>
            </>
          }
        >
          <div className="divide-y divide-ink/10">
            <ToggleRow
              label={t('askRsvp')}
              hint={t('askRsvpHint')}
              checked={event.settings.rsvpEnabled}
              onChange={(v) => save.mutate({ settings: { rsvpEnabled: v } })}
            />
            <ToggleRow
              label={t('askMeal')}
              checked={event.settings.askMealPreference}
              onChange={(v) => save.mutate({ settings: { askMealPreference: v } })}
            />
            <ToggleRow
              label={t('askStay')}
              checked={event.settings.askAccommodation}
              onChange={(v) => save.mutate({ settings: { askAccommodation: v } })}
            />
          </div>
        </Panel>
      </div>
    </div>
  );
}

/** Pre-rendered design thumbnail; admin-published designs have none, so fall back to the colour. */
function DesignThumb({ id, fallback }: { id: string; fallback: string }) {
  const [broken, setBroken] = useState(id.startsWith('adm-'));
  if (broken)
    return <span className="block size-full" style={{ background: fallback }} aria-hidden />;
  return (
    <Image
      src={`/showcase/${id}.jpg`}
      alt=""
      width={216}
      height={384}
      sizes="112px"
      onError={() => setBroken(true)}
      className="size-full object-cover object-top"
    />
  );
}

/** Settings the card's cover never shows: saving only these leaves the link preview as it is. */
const NOT_ON_COVER: ReadonlySet<string> = new Set([
  'musicTrackId',
  'rsvpEnabled',
  'askMealPreference',
  'askAccommodation',
]);

/** Whether a save can change the cover image (anything but the settings above). */
function changesCover(patch: UpdateEventInput): boolean {
  return Object.entries(patch).some(
    ([k, v]) =>
      v !== undefined &&
      (k !== 'settings' || Object.keys(v as object).some((s) => !NOT_ON_COVER.has(s))),
  );
}
