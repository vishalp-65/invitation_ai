'use client';

import type { CSSProperties } from 'react';
import { useEditSrc } from './edits';

export type CoverFrame = 'arch' | 'circle' | 'rounded' | 'polaroid';

/**
 * The host's cover photo in a frame, shared by every cover layout so any design can show it.
 * Plain <img> + borders (no filters), eager and high priority: it is the first thing guests see.
 */
export function CoverPhoto({ src: designSrc, frame, size = 'md', color = 'currentColor', focus, className = '', style, editKey }: { src: string; frame: CoverFrame; size?: 'sm' | 'md' | 'lg'; color?: string; focus?: string; className?: string; style?: CSSProperties; /** On-page edit key (crop, zoom, filter). */ editKey?: string }) {
  const src = useEditSrc(editKey, designSrc);
  const dims = {
    sm: frame === 'circle' ? 'size-32' : 'h-40 w-32',
    md: frame === 'circle' ? 'size-44' : 'h-60 w-44',
    lg: frame === 'circle' ? 'size-56 sm:size-64' : 'h-72 w-56 sm:h-96 sm:w-72',
  }[size];
  const img = (
    // eslint-disable-next-line @next/next/no-img-element -- host photo on our storage
    <img src={src} alt="" decoding="async" fetchPriority="high" className="size-full object-cover" style={focus ? { objectPosition: focus } : undefined} data-e={editKey} data-ek={editKey ? 'photo' : undefined} />
  );
  if (frame === 'polaroid') {
    return (
      <div className={`inline-block rotate-[-2deg] bg-white p-2.5 pb-9 ${className}`} style={{ boxShadow: '0 18px 40px -22px rgb(0 0 0 / 0.5)', ...style }}>
        <div className={`${dims} overflow-hidden`} data-ef="">
          {img}
        </div>
      </div>
    );
  }
  const shape = frame === 'arch' ? 'rounded-t-full' : frame === 'circle' ? 'rounded-full' : 'rounded-[28px]';
  return (
    // `data-ef`: this div is the photo's own frame, so on-page edits move / crop / reshape it.
    <div className={`${dims} ${shape} overflow-hidden border-4 ${className}`} style={{ borderColor: color, ...style }} data-ef="">
      {img}
    </div>
  );
}
