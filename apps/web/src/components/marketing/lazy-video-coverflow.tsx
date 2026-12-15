'use client';

import dynamic from 'next/dynamic';
import { useRef } from 'react';
import { useNearViewport } from '@/lib/observe';

const VideoDesignCoverflow = dynamic(() => import('./design-coverflow').then((m) => m.VideoDesignCoverflow), { ssr: false });

/**
 * The video design carousel, fetched when the visitor scrolls near it. It draws every scene live, so
 * it needs the painted scenes and the design catalogue: too much to load for a section far down the
 * landing page. The box keeps the carousel's height, so nothing jumps when it arrives.
 */
export function LazyVideoCoverflow({ hi }: { hi: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const near = useNearViewport(box, { rootMargin: '1200px' });
  return (
    <div ref={box} className="h-[min(100svh,860px)] min-h-[560px] sm:min-h-[600px]">
      {near && <VideoDesignCoverflow hi={hi} />}
    </div>
  );
}
