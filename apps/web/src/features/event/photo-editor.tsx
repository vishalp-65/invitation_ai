'use client';

import { AI_PHOTO_STYLES, type AiPhotoStyle, type MediaAssetDto } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import {
  Crop,
  FlipHorizontal2,
  Loader2,
  RotateCcw,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { api, ApiError } from '@/lib/api';
import {
  ADJUST_RANGES,
  ADJUST_ZERO,
  EDIT_DEFAULT,
  FILTER_PRESETS,
  cropRect,
  deleteMyFilter,
  isEdited,
  loadForEdit,
  myFilters,
  recipeOf,
  renderEdit,
  saveMyFilter,
  shrinkTo,
  toUploadBlob,
  type Adjust,
  type FilterPreset,
  type PhotoEdit,
} from '@/lib/photo-filters';
import { uploadEditedPhoto } from '@/lib/upload';
import { useL } from '@/lib/use-l';

type Tool = 'filters' | 'adjust' | 'crop' | 'ai';
const TOOLS: Array<{ id: Tool; label: string; icon: typeof Wand2 }> = [
  { id: 'filters', label: 'Filters', icon: Wand2 },
  { id: 'adjust', label: 'Adjust', icon: SlidersHorizontal },
  { id: 'crop', label: 'Crop & rotate', icon: Crop },
  { id: 'ai', label: 'AI styles', icon: Sparkles },
];

const ASPECTS: Array<{ label: string; value: number | null }> = [
  { label: 'Original', value: null },
  { label: 'Square', value: 1 },
  { label: 'Portrait 3:4', value: 3 / 4 },
  { label: 'Post 4:5', value: 4 / 5 },
  { label: 'Story 9:16', value: 9 / 16 },
  { label: 'Wide 16:9', value: 16 / 9 },
  { label: 'Landscape 4:3', value: 4 / 3 },
];

const PREVIEW_PX = 1000;
const THUMB_PX = 132;
const SAVE_PX = 2400;

interface Quota {
  background: { remaining: number };
  configured: boolean;
}

export interface EditablePhoto {
  id: string;
  url: string;
}

/**
 * The photo editor: filters with live thumbnails of the host's own photo, sliders, crop / rotate,
 * the host's own saved filters, and AI art styles (one credit each). Saving uploads the edited
 * photo as a new photo; the original is kept in the library.
 */
export function PhotoEditor({
  eventId,
  photo,
  onClose,
  onSaved,
  onUpgrade,
}: {
  eventId: string;
  /** null: closed. */
  photo: EditablePhoto | null;
  onClose: () => void;
  /** `asset` is the new photo; `keepOriginal` asks to keep the old one next to it. */
  onSaved: (asset: MediaAssetDto, keepOriginal: boolean) => void;
  onUpgrade?: () => void;
}) {
  const L = useL();
  return (
    <Dialog
      open={Boolean(photo)}
      onClose={onClose}
      title={L('Edit photo')}
      size="lg"
      focusField={false}
    >
      {photo && (
        <EditorBody
          key={photo.id}
          eventId={eventId}
          photo={photo}
          onClose={onClose}
          onSaved={onSaved}
          onUpgrade={onUpgrade}
        />
      )}
    </Dialog>
  );
}

function EditorBody({
  eventId,
  photo,
  onClose,
  onSaved,
  onUpgrade,
}: {
  eventId: string;
  photo: EditablePhoto;
  onClose: () => void;
  onSaved: (asset: MediaAssetDto, keepOriginal: boolean) => void;
  onUpgrade?: () => void;
}) {
  const L = useL();
  const qc = useQueryClient();
  const [tool, setTool] = useState<Tool>('filters');
  const [edit, setEdit] = useState<PhotoEdit>(EDIT_DEFAULT);
  /** The photo being edited: the original, or an AI result made in this session. */
  const [base, setBase] = useState<{
    asset: EditablePhoto & { dto?: MediaAssetDto };
    full: ImageBitmap;
    preview: HTMLCanvasElement;
    thumb: HTMLCanvasElement;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [mine, setMine] = useState<FilterPreset[]>([]);
  const [compare, setCompare] = useState(false);
  const [saving, setSaving] = useState(false);
  const [keepOriginal, setKeepOriginal] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { data: quota } = useQuery({
    queryKey: ['ai-quota', eventId],
    queryFn: () => api<Quota>(`/ai/quota/${eventId}`),
    staleTime: 60_000,
  });

  useEffect(() => setMine(myFilters()), []);

  const open = useCallback(
    async (asset: EditablePhoto & { dto?: MediaAssetDto }) => {
      setError(null);
      try {
        const full = await loadForEdit(asset.url);
        setBase({
          asset,
          full,
          preview: shrinkTo(full, PREVIEW_PX),
          thumb: shrinkTo(full, THUMB_PX * 2),
        });
      } catch {
        setError(
          L('This photo could not be opened for editing. Check your connection and try again.'),
        );
      }
    },
    [L],
  );

  useEffect(() => {
    void open(photo);
  }, [photo, open]);
  useEffect(() => () => base?.full.close(), [base]);

  // Live preview: one frame per change at most.
  useEffect(() => {
    if (!base) return;
    const id = requestAnimationFrame(() => {
      const view = compare
        ? { ...EDIT_DEFAULT, crop: edit.crop, rotate: edit.rotate, flip: edit.flip }
        : edit;
      if (canvas.current)
        renderEdit(base.preview, view, PREVIEW_PX, mine, { into: canvas.current });
    });
    return () => cancelAnimationFrame(id);
  }, [base, edit, compare, mine]);

  // Filter thumbnails of the host's own photo: drawn once (and after a turn / flip), a few per frame.
  const geoKey = `${edit.rotate}${edit.flip}`;
  const thumbGeo = useRef('');
  useEffect(() => {
    if (!base) return;
    let cancelled = false;
    // A new photo or a turn redraws all; saving a filter only draws the new one.
    const key = `${base.asset.id}:${geoKey}`;
    const fresh = thumbGeo.current !== key;
    thumbGeo.current = key;
    if (fresh) setThumbs({});
    const list = [...FILTER_PRESETS, ...mine].filter((p) => fresh || !thumbs[p.id]);
    if (!list.length) return;
    const geo = { ...EDIT_DEFAULT, rotate: edit.rotate, flip: edit.flip };
    let i = 0;
    const step = () => {
      if (cancelled) return;
      const batch: Record<string, string> = {};
      for (const end = Math.min(list.length, i + 4); i < end; i++) {
        const p = list[i]!;
        batch[p.id] = renderEdit(base.thumb, { ...geo, preset: p.id }, THUMB_PX, mine, {
          square: true,
        }).toDataURL('image/jpeg', 0.8);
      }
      setThumbs((t) => ({ ...t, ...batch }));
      if (i < list.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return () => void (cancelled = true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- geoKey stands for rotate + flip
  }, [base, mine, geoKey]);

  const setAdjust = (key: keyof Adjust, v: number) =>
    setEdit((e) => ({ ...e, adjust: { ...e.adjust, [key]: v } }));
  const edited = isEdited(edit);
  const changed = edited || base?.asset.id !== photo.id;

  async function save() {
    if (!base) return;
    if (!edited) {
      // An AI result with no further edits is already stored.
      if (base.asset.dto && base.asset.id !== photo.id) onSaved(base.asset.dto, keepOriginal);
      onClose();
      return;
    }
    setSaving(true);
    try {
      await new Promise((r) => setTimeout(r, 32));
      const out = renderEdit(base.full, edit, SAVE_PX, mine);
      const blob = await toUploadBlob(out);
      const asset = await uploadEditedPhoto(eventId, blob);
      void qc.invalidateQueries({ queryKey: ['events', eventId, 'media'] });
      onSaved(asset, keepOriginal);
      toast.success(
        keepOriginal
          ? L('Edited copy added. Your original is still there.')
          : L('Photo updated. The original stays in your library.'),
      );
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function runAi(kind: 'painting' | 'portrait', style?: AiPhotoStyle) {
    if (!base) return;
    const busyKey = style ?? kind;
    setAiBusy(busyKey);
    try {
      // AI works on the stored photo; bake pending edits first so it sees the crop and colours.
      let sourceId = base.asset.id;
      if (edited) {
        const up = await uploadEditedPhoto(
          eventId,
          await toUploadBlob(renderEdit(base.full, edit, SAVE_PX, mine)),
        );
        sourceId = up.id;
      }
      const asset = await api<MediaAssetDto>('/ai/images', {
        method: 'POST',
        json: { eventId, kind, sourceAssetId: sourceId, ...(style ? { style } : {}) },
      });
      void qc.invalidateQueries({ queryKey: ['events', eventId, 'media'] });
      void qc.invalidateQueries({ queryKey: ['ai-quota', eventId] });
      setEdit(EDIT_DEFAULT);
      await open({ id: asset.id, url: asset.url, dto: asset });
      setTool('filters');
      toast.success(L('Done. Add a filter on top, or press Save to use it.'));
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        toast.message(err.message);
        onUpgrade?.();
      } else
        toast.error(
          err instanceof ApiError ? err.message : L('The AI is busy. Try again in a minute.'),
        );
    } finally {
      setAiBusy(null);
    }
  }

  // Drag the photo inside the crop frame.
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (tool !== 'crop') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, cx: edit.crop.x, cy: edit.crop.y };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d || !base) return;
    const r = cropRect(base.preview.width, base.preview.height, edit);
    const shown = e.currentTarget.getBoundingClientRect();
    const perPx = r.w / shown.width;
    const slackX = (r.W - r.w) / 2;
    const slackY = (r.H - r.h) / 2;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    const x = slackX > 0 ? clamp(d.cx - ((e.clientX - d.x) * perPx) / slackX) : 0;
    const y = slackY > 0 ? clamp(d.cy - ((e.clientY - d.y) * perPx) / slackY) : 0;
    setEdit((ed) => ({ ...ed, crop: { ...ed.crop, x, y } }));
  };
  const onPointerUp = () => void (drag.current = null);

  const preset = edit.preset;
  const recipe = useMemo(() => recipeOf(edit, mine), [edit, mine]);

  return (
    <div className="flex max-h-[calc(100svh-6.5rem)] flex-col sm:max-h-[calc(100svh-9rem)]">
      <div className="grid min-h-0 flex-1 gap-0 overflow-y-auto md:grid-cols-[1fr_340px] md:overflow-hidden">
        {/* Preview */}
        <div className="relative flex min-h-[240px] items-center justify-center bg-ink/[0.04] p-3 md:min-h-[480px]">
          {error ? (
            <div className="max-w-xs text-center text-sm text-ink-soft">
              <p>{error}</p>
              <Button size="sm" variant="line" className="mt-3" onClick={() => void open(photo)}>
                {L('Try again')}
              </Button>
            </div>
          ) : !base ? (
            <Loader2
              className="size-6 animate-spin text-ink-soft"
              aria-label={L('Opening the photo')}
            />
          ) : (
            <canvas
              ref={canvas}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className={clsx(
                'max-h-[40svh] max-w-full rounded-[8px] object-contain md:max-h-[62svh]',
                tool === 'crop' && 'cursor-grab touch-none active:cursor-grabbing',
              )}
            />
          )}
          {base && (
            <button
              type="button"
              onPointerDown={() => setCompare(true)}
              onPointerUp={() => setCompare(false)}
              onPointerLeave={() => setCompare(false)}
              onKeyDown={(e) => e.key === ' ' && setCompare(true)}
              onKeyUp={() => setCompare(false)}
              className="absolute right-3 top-3 h-8 select-none rounded-[8px] border border-ink/15 bg-surface px-3 text-xs font-medium"
            >
              {compare ? L('Before') : L('Hold to compare')}
            </button>
          )}
          {tool === 'crop' && base && (
            <p className="absolute inset-x-0 bottom-2 text-center text-xs text-ink-soft">
              {L('Drag the photo to move it inside the frame')}
            </p>
          )}
          {aiBusy && (
            <div className="absolute inset-0 grid place-items-center bg-black/45 text-white">
              <div className="text-center text-sm">
                <Loader2 className="mx-auto size-7 animate-spin" aria-hidden />
                <p className="mt-2">{L('Painting your photo… about 20 seconds')}</p>
              </div>
            </div>
          )}
        </div>

        {/* Tools */}
        <div className="flex min-h-0 flex-col border-t border-ink/10 md:border-l md:border-t-0">
          <nav
            className="grid shrink-0 grid-cols-4 border-b border-ink/10"
            role="tablist"
            aria-label={L('Photo tools')}
          >
            {TOOLS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tool === id}
                onClick={() => setTool(id)}
                className="flex h-14 flex-col items-center justify-center gap-0.5 border-b-2 border-transparent px-1 text-[11px] font-medium text-ink-soft aria-selected:border-ink aria-selected:text-ink"
              >
                <Icon className="size-4" aria-hidden />
                {L(label)}
              </button>
            ))}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {tool === 'filters' && (
              <>
                <FilterGrid
                  list={FILTER_PRESETS}
                  thumbs={thumbs}
                  selected={preset}
                  onPick={(id) => setEdit((e) => ({ ...e, preset: id, strength: 100 }))}
                />
                {preset !== 'none' && (
                  <label className="mt-4 block text-sm">
                    <span className="flex justify-between text-ink-soft">
                      {L('Strength')} <span className="font-mono text-xs">{edit.strength}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={edit.strength}
                      onChange={(e) => setEdit((x) => ({ ...x, strength: Number(e.target.value) }))}
                      className="mt-1 w-full accent-[var(--color-primary)]"
                    />
                  </label>
                )}
                <div className="mt-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-soft">
                      {L('My filters')}
                    </p>
                    {naming === null && (
                      <Button
                        size="xs"
                        variant="line"
                        disabled={!edited || !base}
                        onClick={() => setNaming('')}
                      >
                        {L('Save current look')}
                      </Button>
                    )}
                  </div>
                  {naming !== null && (
                    <form
                      className="mt-2 flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const next = saveMyFilter(naming || L('My filter'), recipe);
                        setMine(next);
                        setEdit((x) => ({
                          ...x,
                          preset: next[0]!.id,
                          strength: 100,
                          adjust: ADJUST_ZERO,
                        }));
                        setNaming(null);
                        toast.success(L('Saved. Use it on any photo on this device.'));
                      }}
                    >
                      <input
                        autoFocus
                        value={naming}
                        maxLength={24}
                        onChange={(e) => setNaming(e.target.value)}
                        placeholder={L('Name, e.g. Sangeet glow')}
                        className="h-9 min-w-0 flex-1 rounded-[8px] border border-ink/15 bg-transparent px-3 text-sm"
                      />
                      <Button size="sm" type="submit">
                        {L('Save')}
                      </Button>
                      <Button size="sm" variant="quiet" onClick={() => setNaming(null)}>
                        {L('Cancel')}
                      </Button>
                    </form>
                  )}
                  {mine.length ? (
                    <FilterGrid
                      list={mine}
                      thumbs={thumbs}
                      selected={preset}
                      onPick={(id) => setEdit((e) => ({ ...e, preset: id, strength: 100 }))}
                      onDelete={(id) => {
                        setMine(deleteMyFilter(id));
                        if (preset === id) setEdit((e) => ({ ...e, preset: 'none' }));
                      }}
                    />
                  ) : (
                    <p className="mt-2 text-xs text-ink-soft">
                      {L(
                        'Pick a filter, tweak it in Adjust, then save it here to reuse on your other photos.',
                      )}
                    </p>
                  )}
                </div>
              </>
            )}

            {tool === 'adjust' && (
              <div className="flex flex-col gap-3">
                {ADJUST_RANGES.map(({ key, label, min }) => (
                  <label key={key} className="block text-sm">
                    <span className="flex justify-between">
                      <span>{L(label)}</span>
                      <button
                        type="button"
                        className="font-mono text-xs text-ink-soft hover:text-ink"
                        onClick={() => setAdjust(key, 0)}
                        aria-label={`${L('Reset')} ${L(label)}`}
                      >
                        {edit.adjust[key] > 0 && min < 0 ? '+' : ''}
                        {edit.adjust[key]}
                      </button>
                    </span>
                    <input
                      type="range"
                      min={min}
                      max={100}
                      value={edit.adjust[key]}
                      onChange={(e) => setAdjust(key, Number(e.target.value))}
                      onDoubleClick={() => setAdjust(key, 0)}
                      className="mt-1 w-full accent-[var(--color-primary)]"
                    />
                  </label>
                ))}
                <Button
                  size="sm"
                  variant="quiet"
                  className="self-start"
                  onClick={() => setEdit((e) => ({ ...e, adjust: ADJUST_ZERO }))}
                >
                  <RotateCcw className="size-4" /> {L('Reset sliders')}
                </Button>
              </div>
            )}

            {tool === 'crop' && (
              <>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-soft">
                  {L('Shape')}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ASPECTS.map((a) => (
                    <button
                      key={a.label}
                      type="button"
                      aria-pressed={edit.crop.aspect === a.value}
                      onClick={() =>
                        setEdit((e) => ({ ...e, crop: { ...e.crop, aspect: a.value, x: 0, y: 0 } }))
                      }
                      className="h-9 rounded-[8px] border border-ink/10 px-3 text-sm aria-pressed:tint-primary aria-pressed:border-transparent"
                    >
                      {L(a.label)}
                    </button>
                  ))}
                </div>
                <label className="mt-5 block text-sm">
                  <span className="flex justify-between">
                    {L('Zoom')}{' '}
                    <span className="font-mono text-xs text-ink-soft">
                      {edit.crop.zoom.toFixed(1)}×
                    </span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={edit.crop.zoom}
                    onChange={(e) =>
                      setEdit((x) => ({ ...x, crop: { ...x.crop, zoom: Number(e.target.value) } }))
                    }
                    className="mt-1 w-full accent-[var(--color-primary)]"
                  />
                </label>
                <div className="mt-5 grid grid-cols-3 gap-2">
                  <Button
                    size="sm"
                    variant="line"
                    onClick={() =>
                      setEdit((e) => ({
                        ...e,
                        rotate: ((e.rotate + 270) % 360) as PhotoEdit['rotate'],
                        crop: { ...e.crop, x: 0, y: 0 },
                      }))
                    }
                  >
                    <RotateCcw className="size-4" /> {L('Left')}
                  </Button>
                  <Button
                    size="sm"
                    variant="line"
                    onClick={() =>
                      setEdit((e) => ({
                        ...e,
                        rotate: ((e.rotate + 90) % 360) as PhotoEdit['rotate'],
                        crop: { ...e.crop, x: 0, y: 0 },
                      }))
                    }
                  >
                    <RotateCw className="size-4" /> {L('Right')}
                  </Button>
                  <Button
                    size="sm"
                    variant={edit.flip ? 'primary' : 'line'}
                    onClick={() => setEdit((e) => ({ ...e, flip: !e.flip }))}
                  >
                    <FlipHorizontal2 className="size-4" /> {L('Flip')}
                  </Button>
                </div>
                <Button
                  size="sm"
                  variant="quiet"
                  className="mt-3"
                  onClick={() =>
                    setEdit((e) => ({ ...e, crop: EDIT_DEFAULT.crop, rotate: 0, flip: false }))
                  }
                >
                  <RotateCcw className="size-4" /> {L('Reset crop')}
                </Button>
              </>
            )}

            {tool === 'ai' && (
              <>
                <p className="text-sm text-ink-soft">
                  {L('AI repaints your photo in a new style. Faces and outfits stay the same.')}{' '}
                  {quota && (
                    <span className="font-medium text-ink">
                      {L('AI edits left')}: {quota.background.remaining}
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs text-ink-soft">
                  {L('Thumbnails show roughly what to expect. Your original is never changed.')}
                </p>
                <ul className="mt-3 grid grid-cols-2 gap-2">
                  {AI_PHOTO_STYLES.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        disabled={Boolean(aiBusy) || !base || quota?.configured === false}
                        onClick={() => void runAi('painting', s.id)}
                        className="group flex w-full flex-col overflow-hidden rounded-[12px] border border-ink/10 text-left transition-colors hover:border-ink/40 disabled:opacity-60"
                      >
                        <span className="relative block aspect-square bg-ink/5">
                          {thumbs.none && (
                            // eslint-disable-next-line @next/next/no-img-element -- generated in the browser
                            <img
                              src={thumbs.none}
                              alt=""
                              className="size-full object-cover"
                              style={{ filter: s.demo }}
                            />
                          )}
                          <span className="absolute left-1.5 top-1.5 rounded-[6px] bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            AI
                          </span>
                          {aiBusy === s.id && (
                            <span className="absolute inset-0 grid place-items-center bg-black/40 text-white">
                              <Loader2 className="size-5 animate-spin" aria-hidden />
                            </span>
                          )}
                        </span>
                        <span className="block px-2.5 py-2">
                          <span className="block text-sm font-medium">{L(s.label)}</span>
                          <span className="block text-xs text-ink-soft">{L(s.blurb)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={Boolean(aiBusy) || !base || quota?.configured === false}
                  onClick={() => void runAi('portrait')}
                  className="mt-3 flex w-full items-center gap-3 rounded-[12px] border border-ink/10 p-3 text-left hover:border-ink/40 disabled:opacity-60"
                >
                  {aiBusy === 'portrait' ? (
                    <Loader2 className="size-5 animate-spin" aria-hidden />
                  ) : (
                    <Scissors className="size-5 shrink-0" aria-hidden />
                  )}
                  <span>
                    <span className="block text-sm font-medium">{L('Cut out the people')}</span>
                    <span className="block text-xs text-ink-soft">
                      {L('Removes the background so the design shows around you')}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!base}
                  onClick={() => {
                    setEdit((e) => ({
                      ...e,
                      preset: 'vivid',
                      strength: 60,
                      adjust: {
                        ...e.adjust,
                        exposure: 6,
                        shadows: 18,
                        highlights: -10,
                        sharpen: 25,
                      },
                    }));
                    setTool('adjust');
                  }}
                  className="mt-2 flex w-full items-center gap-3 rounded-[12px] border border-ink/10 p-3 text-left hover:border-ink/40 disabled:opacity-60"
                >
                  <SunMedium className="size-5 shrink-0" aria-hidden />
                  <span>
                    <span className="block text-sm font-medium">{L('Auto enhance')}</span>
                    <span className="block text-xs text-ink-soft">
                      {L('Brighter faces, clearer details. Free, no AI credit')}
                    </span>
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-ink/10 px-4 py-3">
        <div className="flex items-center gap-3">
          <Button
            size="sm"
            variant="quiet"
            disabled={!edited}
            onClick={() => setEdit(EDIT_DEFAULT)}
          >
            <RotateCcw className="size-4" /> {L('Reset all')}
          </Button>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-soft">
            <input
              type="checkbox"
              checked={keepOriginal}
              onChange={(e) => setKeepOriginal(e.target.checked)}
              className="size-4 accent-[var(--color-primary)]"
            />
            {L('Keep the original too')}
          </label>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="line" onClick={onClose}>
            {L('Cancel')}
          </Button>
          <Button
            size="sm"
            onClick={() => void save()}
            loading={saving}
            disabled={!base || !changed || Boolean(aiBusy)}
          >
            {L('Save photo')}
          </Button>
        </div>
      </footer>
    </div>
  );
}

function FilterGrid({
  list,
  thumbs,
  selected,
  onPick,
  onDelete,
}: {
  list: readonly FilterPreset[];
  thumbs: Record<string, string>;
  selected: string;
  onPick: (id: string) => void;
  onDelete?: (id: string) => void;
}) {
  const L = useL();
  return (
    <ul className="mt-2 grid grid-cols-3 gap-2" role="radiogroup">
      {list.map((p) => (
        <li key={p.id} className="relative">
          <button
            type="button"
            role="radio"
            aria-checked={selected === p.id}
            onClick={() => onPick(p.id)}
            className="group w-full text-left"
          >
            <span className="block aspect-square overflow-hidden rounded-[8px] border-2 border-transparent bg-ink/5 group-aria-checked:border-primary">
              {thumbs[p.id] ? (
                // eslint-disable-next-line @next/next/no-img-element -- generated in the browser
                <img src={thumbs[p.id]} alt="" className="size-full object-cover" />
              ) : (
                <span className="skeleton block size-full" />
              )}
            </span>
            <span className="mt-1 block truncate text-center text-xs group-aria-checked:font-semibold">
              {L(p.name)}
            </span>
          </button>
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(p.id)}
              aria-label={`${L('Delete')} ${p.name}`}
              className="absolute right-1 top-1 grid size-6 place-items-center rounded-[6px] bg-white/90 text-neutral-800 hover:bg-white"
            >
              <Trash2 className="size-3" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
