'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2, Pause, Play, VolumeX } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { api } from '@/lib/api';

export interface LibraryTrack {
  id: string;
  title: string;
  mood: string;
  durationSec: number;
  url: string;
}

/** The music library (public, cached for the session). */
export function useMusicLibrary() {
  return useQuery({
    queryKey: ['music'],
    queryFn: () => api<{ items: LibraryTrack[] }>('/music'),
    select: (d) => d.items,
    staleTime: 30 * 60_000,
  });
}

/*
 * One <audio> for every preview button on the page, created on first use: starting a preview
 * stops the one before, and nothing downloads until someone presses play.
 */
type State = { url: string | null; status: 'idle' | 'loading' | 'playing' | 'error' };
let state: State = { url: null, status: 'idle' };
let player: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

function getPlayer() {
  if (player) return player;
  player = new Audio();
  player.preload = 'none';
  player.onplaying = () => set({ url: state.url, status: 'playing' });
  // Only a playing song turns idle here: switching tracks also fires `pause` while the next one loads.
  player.onpause = () => state.status === 'playing' && set({ url: state.url, status: 'idle' });
  player.onended = () => set({ url: state.url, status: 'idle' });
  player.onerror = () => set({ url: state.url, status: 'error' });
  return player;
}

export function stopPreview() {
  player?.pause();
}

function toggle(url: string) {
  const p = getPlayer();
  if (state.url === url && (state.status === 'playing' || state.status === 'loading')) {
    p.pause();
    return set({ url, status: 'idle' });
  }
  if (state.url !== url) p.src = url;
  set({ url, status: 'loading' });
  p.play().catch(() => {
    // A failed load is reported by onerror; anything else (e.g. interrupted) just resets.
    if (state.status === 'loading') set({ url, status: 'idle' });
  });
}

/** Play / pause a song before choosing it. `url` null → nothing to preview (button disabled). */
export function TrackPreview({ url, label = 'Listen' }: { url: string | null | undefined; label?: string }) {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  const mine = Boolean(url) && s.url === url;
  const status = mine ? s.status : 'idle';
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  useEffect(() => {
    if (status === 'error') setFailed(true);
  }, [status]);
  // Leaving the panel stops the song.
  useEffect(() => () => {
    if (state.url === url) stopPreview();
  }, [url]);

  const unavailable = !url || failed;
  const Icon = unavailable ? VolumeX : status === 'loading' ? Loader2 : status === 'playing' ? Pause : Play;
  const text = !url ? 'No song' : failed ? 'Song not available' : status === 'playing' ? 'Pause' : label;
  return (
    <button
      type="button"
      onClick={() => url && !failed && toggle(url)}
      disabled={unavailable}
      aria-pressed={status === 'playing'}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-ink/10 px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60"
    >
      <Icon className={`size-4 ${status === 'loading' ? 'animate-spin' : ''}`} aria-hidden />
      {text}
    </button>
  );
}
