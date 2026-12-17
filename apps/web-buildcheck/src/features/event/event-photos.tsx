'use client';

import { type EventDto, type MediaAssetDto, type UpdateEventInput } from '@cardai/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { ChevronDown, ImagePlus, Plus, Star, Trash2, Wand2 } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { qk } from '@/lib/hooks';
import { failureSummary, uploadPhotos, type UploadStatus } from '@/lib/upload';
import { LoadError } from '@/components/ui/load-error';
import { useL } from '@/lib/use-l';
import { PhotoEditor, type EditablePhoto } from './photo-editor';
import { useEventMedia } from './use-event-media';

const MAX = 6;
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];

/** A photo on its way up: shown at once from the device, with its progress. */
interface Pending {
  key: string;
  preview: string;
  status: UploadStatus;
}

const isPhoto = (m: MediaAssetDto) => m.contentType.startsWith('image/');

/**
 * "Your photos": the couple's / family's photos used by all three outputs. The first photo is the
 * cover (card, video, website); couple designs use the first two. Hosts add (button, drop or
 * paste), reorder, edit (filters, crop, AI styles) and bring back earlier photos from the library.
 * Lists always show the small thumbnail copy, never the full photo.
 */
export function EventPhotos({
  event,
  onChange,
  onUpgrade,
  compact = false,
}: {
  event: EventDto;
  onChange?: () => void;
  onUpgrade?: () => void;
  compact?: boolean;
}) {
  const L = useL();
  const qc = useQueryClient();
  const { data: media, isError, refetch } = useEventMedia(event.id);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [editing, setEditing] = useState<EditablePhoto | null>(null);
  const [dropping, setDropping] = useState(false);
  const [library, setLibrary] = useState(false);
  const ids = event.settings.photoAssetIds;
  const byId = new Map((media ?? []).map((m) => [m.id, m]));
  const photos = ids.map((id) => byId.get(id)).filter((m): m is MediaAssetDto => Boolean(m));
  const unused = (media ?? []).filter((m) => isPhoto(m) && !ids.includes(m.id)).slice(0, 24);

  const save = useMutation({
    mutationFn: (photoAssetIds: string[]) =>
      api<EventDto>(`/events/${event.id}`, {
        method: 'PATCH',
        json: { settings: { photoAssetIds } } satisfies UpdateEventInput,
      }),
    onMutate: (photoAssetIds) => {
      // Instant reorder / remove on screen; the server copy follows.
      qc.setQueryData<EventDto>(qk.event(event.id), (e) =>
        e ? { ...e, settings: { ...e.settings, photoAssetIds } } : e,
      );
    },
    onSuccess: (updated) => {
      qc.setQueryData(qk.event(event.id), updated);
      onChange?.();
    },
    onError: (err) => {
      toast.error((err as Error).message);
      void qc.invalidateQueries({ queryKey: qk.event(event.id) });
    },
  });
  /** New photos go straight into the list on screen (no waiting for a refetch). */
  const addToMedia = (assets: MediaAssetDto[]) =>
    qc.setQueryData<{ items: MediaAssetDto[] }>(qk.media(event.id), (d) => ({
      items: [...assets, ...(d?.items ?? []).filter((m) => !assets.some((a) => a.id === m.id))],
    }));

  // Free the device previews when the panel goes away.
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  useEffect(() => () => pendingRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  async function add(list: File[]) {
    const files = list.filter((f) => ACCEPT.includes(f.type));
    if (list.length && !files.length) return toast.error(L('Use a JPG, PNG or WebP photo.'));
    if (!files.length) return;
    const room = MAX - ids.length - pending.length;
    if (room <= 0)
      return toast.message(L('Up to {max} photos. Remove one to add another.', { max: MAX }));
    const take = files.slice(0, room);
    if (files.length > room)
      toast.message(L('Only {room} more fit. Up to {max} photos.', { room, max: MAX }));
    const batch = take.map((f, i) => ({
      key: `${Date.now()}-${i}`,
      preview: URL.createObjectURL(f),
      status: { step: 'preparing' } as UploadStatus,
    }));
    setPending((p) => [...p, ...batch]);
    try {
      const { done, failed } = await uploadPhotos(event.id, take, {
        onStatus: (i, status) =>
          setPending((p) => p.map((x) => (x.key === batch[i]!.key ? { ...x, status } : x))),
      });
      if (failed.length) toast.error(failureSummary(failed));
      if (done.length) {
        addToMedia(done);
        const current =
          qc.getQueryData<EventDto>(qk.event(event.id))?.settings.photoAssetIds ?? ids;
        save.mutate([...current, ...done.map((d) => d.id)].slice(0, MAX));
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      batch.forEach((b) => URL.revokeObjectURL(b.preview));
      setPending((p) => p.filter((x) => !batch.some((b) => b.key === x.key)));
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const move = (id: string, to: number) => {
    const rest = ids.filter((x) => x !== id);
    rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id);
    save.mutate(rest);
  };

  /** The editor saved: swap the photo (or add the copy right after it). */
  const onEdited = (asset: MediaAssetDto, keepOriginal: boolean, oldId: string) => {
    addToMedia([asset]);
    const i = ids.indexOf(oldId);
    if (i < 0) return save.mutate([...ids, asset.id].slice(0, MAX));
    if (keepOriginal && ids.length < MAX)
      return save.mutate([...ids.slice(0, i + 1), asset.id, ...ids.slice(i + 1)]);
    if (keepOriginal)
      toast.message(
        L(
          'All 6 places are used, so the edit replaced the photo. The original is in your library.',
        ),
      );
    save.mutate(ids.map((x) => (x === oldId ? asset.id : x)));
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDropping(false);
    void add([...e.dataTransfer.files]);
  };

  const full = ids.length + pending.length >= MAX;

  return (
    <section
      className={clsx(
        'rounded-[var(--radius-card)] border p-5 transition-colors sm:p-6',
        dropping ? 'border-primary bg-primary/5' : 'border-ink/10 bg-surface',
      )}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setDropping(true);
        }
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setDropping(false)}
      onDrop={onDrop}
      onPaste={(e) => {
        const files = [...e.clipboardData.files];
        if (files.length) void add(files);
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold">{L('Your photos')}</h2>
          <p className="mt-0.5 text-sm text-ink-soft">
            {compact
              ? L('Shown in your card, video and website.')
              : L(
                  'Shown in your card, video and website. The first photo is the cover; couple designs use the first two.',
                )}
          </p>
        </div>
        <span className="shrink-0 text-xs text-ink-soft">
          {ids.length}/{MAX}
        </span>
      </div>

      {isError && !media && ids.length > 0 && <LoadError className="mt-3 !py-8" onRetry={refetch} />}
      {/* Never narrower than the three buttons on a photo. */}
      <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(6.75rem,1fr))] gap-2">
        {!media && !isError && ids.map((id) => <li key={id} className="skeleton aspect-[3/4] rounded-[8px]" aria-hidden />)}
        {photos.map((p, i) => (
          <li
            key={p.id}
            className="group relative aspect-[3/4] overflow-hidden rounded-[8px] bg-ink/5"
          >
            <button
              type="button"
              onClick={() => setEditing({ id: p.id, url: p.url })}
              className="block size-full"
              aria-label={`${L('Edit photo')} ${i + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- small stored thumbnail */}
              <img
                src={p.thumbUrl ?? p.url}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
                style={p.focus ? { objectPosition: `${p.focus.x}% ${p.focus.y}%` } : undefined}
              />
            </button>
            {i === 0 && (
              <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-[6px] bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                {L('Cover')}
              </span>
            )}
            <div className="absolute inset-x-1 bottom-1 flex justify-between gap-1">
              <div className="flex gap-1">
                {i > 0 && (
                  <PhotoButton label={L('Make cover')} onClick={() => move(p.id, 0)}>
                    <Star className="size-3.5" />
                  </PhotoButton>
                )}
              </div>
              <div className="flex gap-1">
                <PhotoButton
                  label={L('Edit, filters and AI styles')}
                  onClick={() => setEditing({ id: p.id, url: p.url })}
                >
                  <Wand2 className="size-3.5" />
                </PhotoButton>
                <PhotoButton
                  label={L('Remove')}
                  onClick={() => save.mutate(ids.filter((x) => x !== p.id))}
                >
                  <Trash2 className="size-3.5" />
                </PhotoButton>
              </div>
            </div>
          </li>
        ))}
        {pending.map((p) => (
          <li key={p.key} className="relative aspect-[3/4] overflow-hidden rounded-[8px] bg-ink/5">
            {/* eslint-disable-next-line @next/next/no-img-element -- device preview */}
            <img src={p.preview} alt="" className="size-full object-cover opacity-60" />
            <div className="absolute inset-x-2 bottom-2">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/50">
                <div
                  className="h-full bg-primary transition-[width] duration-300"
                  style={{
                    width: `${p.status.step === 'saving' ? 100 : p.status.step === 'preparing' ? 4 : (p.status.pct ?? 0)}%`,
                  }}
                />
              </div>
              <p className="mt-1 text-center text-xs font-medium text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.6)]">
                {p.status.step === 'preparing'
                  ? L('Preparing…')
                  : p.status.step === 'saving'
                    ? L('Finishing…')
                    : `${p.status.pct ?? 0}%`}
              </p>
            </div>
          </li>
        ))}
        {!full && (
          <li>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-1.5 rounded-[8px] border border-dashed border-ink/25 px-2 text-center text-sm text-ink-soft hover:border-ink/50 hover:text-ink"
            >
              <ImagePlus className="size-5" aria-hidden />
              {L('Add photos')}
              <span className="text-[11px] leading-tight max-sm:hidden">
                {L('or drop them here')}
              </span>
            </button>
          </li>
        )}
      </ul>

      {photos.length > 0 && !compact && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-soft">
          <Wand2 className="size-3.5 shrink-0" aria-hidden />{' '}
          {L('Tap a photo for filters, crop and AI styles. Your original stays in the library.')}
        </p>
      )}

      {unused.length > 0 && (
        <div className="mt-3 border-t border-ink/10 pt-3">
          <button
            type="button"
            onClick={() => setLibrary((o) => !o)}
            aria-expanded={library}
            className="flex w-full items-center justify-between text-sm font-medium touch:min-h-10"
          >
            {L('Library')} · {unused.length}
            <ChevronDown
              className={clsx('size-4 transition-transform', library && 'rotate-180')}
              aria-hidden
            />
          </button>
          {library && (
            <>
              <p className="mt-1 text-xs text-ink-soft">
                {L('Earlier photos, originals and AI versions. Tap one to use it again.')}
              </p>
              <ul className="mt-2 grid grid-cols-5 gap-1.5">
                {unused.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      disabled={ids.length >= MAX}
                      onClick={() => save.mutate([...ids, m.id].slice(0, MAX))}
                      aria-label={L('Use this photo')}
                      className="group relative block aspect-square w-full overflow-hidden rounded-[8px] bg-ink/5 disabled:opacity-50"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- small stored thumbnail */}
                      <img
                        src={m.thumbUrl ?? m.url}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover"
                      />
                      <span className="absolute inset-0 grid place-items-center bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100">
                        <Plus className="size-4" aria-hidden />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT.join(',')}
        multiple
        hidden
        onChange={(e) => void add([...(e.target.files ?? [])])}
      />
      <PhotoEditor
        eventId={event.id}
        photo={editing}
        onClose={() => setEditing(null)}
        onSaved={(asset, keep) => editing && onEdited(asset, keep, editing.id)}
        onUpgrade={onUpgrade}
      />
    </section>
  );
}

function PhotoButton({
  label,
  onClick,
  disabled,
  children,
  className,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      data-tip={label}
      className={clsx(
        'hit relative grid size-7 place-items-center rounded-[6px] bg-white/90 text-neutral-800 hover:bg-white disabled:opacity-50',
        className,
      )}
    >
      {children}
    </button>
  );
}
