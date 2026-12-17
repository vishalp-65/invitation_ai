'use client';

import { useQuery } from '@tanstack/react-query';
import { Maximize } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useEvent } from '@/lib/hooks';

interface AlbumPhoto {
  id: string;
  url: string;
  uploader: string;
  approved: boolean;
}
interface Wish {
  id: string;
  name: string;
  message: string;
  hidden?: boolean;
}

const SLIDE_MS = 6000;

/** Keeps the TV or laptop from going to sleep while the wall is open (browsers drop this when the tab is hidden). */
function useKeepAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let open = true;
    const hold = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock
        ?.request('screen')
        .then((l) => {
          if (open) lock = l;
          else void l.release();
        })
        .catch(() => undefined); // not allowed here (low battery): the slideshow still runs
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      open = false;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, []);
}

/**
 * Live photo wall for a TV or projector at the venue: the guests' photos the family approved, as a slideshow
 * (newest first, refreshed every 15 s) with their wishes along the bottom.
 */
export default function PhotoWallPage() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('day');
  const { data: event } = useEvent(id);
  const { data: photos = [], isPending, isError } = useQuery({
    queryKey: ['events', id, 'wall-album'],
    queryFn: () => api<{ items: AlbumPhoto[] }>(`/events/${id}/site/album`),
    select: (d) => d.items.filter((p) => p.approved),
    refetchInterval: 15_000,
  });
  const { data: wishes = [] } = useQuery({
    queryKey: ['events', id, 'wall-wishes'],
    queryFn: () => api<Wish[] | { items: Wish[] }>(`/events/${id}/site/wishes`),
    select: (d) => (Array.isArray(d) ? d : d.items).filter((w) => !w.hidden).slice(0, 30),
    refetchInterval: 30_000,
  });
  const [i, setI] = useState(0);
  const newest = photos[0]?.id;
  const tc = useTranslations('common');

  // A newly approved photo jumps to the front so the guest sees it right away.
  useEffect(() => {
    setI(0);
  }, [newest]);
  useEffect(() => {
    if (photos.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % photos.length), SLIDE_MS);
    return () => clearInterval(t);
    // Starts over with a new photo, so it gets its full time on screen.
  }, [photos.length, newest]);
  useKeepAwake();

  const photo = photos[i % Math.max(1, photos.length)];
  // Fetched while the current one shows, so a slow connection never leaves the screen black between photos.
  const upNext = photos.length > 1 ? photos[(i + 1) % photos.length] : undefined;
  const link = event ? `${typeof window !== 'undefined' ? window.location.host : ''}/i/${event.slug}` : '';

  // A photo that was deleted or won't load is passed over; the pause keeps a lost connection from racing through them all.
  const next = () => {
    const at = i;
    setTimeout(() => setI((n) => (n === at ? (n + 1) % Math.max(1, photos.length) : n)), 1000);
  };

  return (
    <main className="fixed inset-0 overflow-hidden bg-black text-white">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={photo.id} src={photo.url} alt={photo.uploader ? t('photoBy', { name: photo.uploader }) : t('guestPhoto')} onError={next} className="absolute inset-0 size-full animate-fade-up object-contain" />
      ) : (
        <div className="grid h-full place-items-center px-8 text-center">
          <div>
            <p className="text-4xl" lang={event?.language}>
              {event?.title}
            </p>
            {/* The list is asked for again every 15 s, so a lost connection sorts itself out. */}
            {!isPending && <p className="mt-4 text-xl text-white/70">{isError ? tc('loadFailed') : t('wallEmpty')}</p>}
          </div>
        </div>
      )}

      {upNext && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={upNext.url} alt="" aria-hidden className="invisible absolute size-px" />
      )}

      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-4 bg-gradient-to-b from-black/70 to-transparent p-6">
        <div>
          {/* With no photo yet the title is already in the middle of the screen. */}
          {photo && (
            <p className="text-2xl" lang={event?.language}>
              {event?.title}
            </p>
          )}
          {photo?.uploader && <p className="mt-1 text-white/75">{t('photoBy', { name: photo.uploader })}</p>}
        </div>
        <div className="text-right">
          <p className="text-sm text-white/70">{t('addPhotos')}</p>
          <p className="font-mono text-lg">{link}</p>
          <button
            type="button"
            onClick={() => void document.documentElement.requestFullscreen?.()}
            className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/30 px-3 py-1.5 text-xs text-white/80 hover:bg-white/10"
          >
            <Maximize className="size-3.5" aria-hidden /> {t('fullscreen')}
          </button>
        </div>
      </div>

      {wishes.length > 0 && (
        <div className="absolute inset-x-0 bottom-0 overflow-hidden bg-black/60 py-4">
          <div className="flex w-max animate-[marquee_60s_linear_infinite] gap-12 whitespace-nowrap px-6 text-lg motion-reduce:animate-none">
            {[...wishes, ...wishes].map((w, k) => (
              <span key={`${w.id}-${k}`}>
                <span className="text-white/60">{w.name}:</span> {w.message}
              </span>
            ))}
          </div>
        </div>
      )}
      <style>{`@keyframes marquee { from { transform: translateX(0) } to { transform: translateX(-50%) } }`}</style>
    </main>
  );
}
