'use client';

import { BRAND, CANVAS, VIDEO, type DesignData, type DesignDoc } from '@cardai/shared';
import { DesignVideo, planDesignVideo, type DesignRenderProps } from '@cardai/templates';
import { Player } from '@remotion/player';
import { clsx } from 'clsx';
import type { ComponentType } from 'react';
import { useMediaQuery } from '@/lib/use-media-query';

const Video = DesignVideo as unknown as ComponentType<Record<string, unknown>>;

/**
 * In-browser video preview of a designed card: the same composition the worker renders.
 * `quiet`: a small looping picture of the video (dashboard tiles): no controls and not clickable,
 * and a still of the finished cover for people who asked for less motion.
 */
export function DesignPlayer({ design, data, language, musicUrl = null, quiet = false }: { design: DesignDoc; data: DesignData; language: string; musicUrl?: string | null; quiet?: boolean }) {
  const still = useMediaQuery('(prefers-reduced-motion: reduce)') && quiet;
  const props: DesignRenderProps = { design, data, language, page: 0, watermark: false, watermarkText: BRAND.watermarkText, musicUrl, aiClipUrl: null };
  const { durationInFrames } = planDesignVideo(design, VIDEO.fps, false);
  return (
    <div className={clsx('aspect-[9/16] w-full overflow-hidden bg-mist', !quiet && 'rounded-xl')}>
      <Player
        key={still ? 'still' : 'play'}
        component={Video}
        inputProps={props}
        durationInFrames={durationInFrames}
        fps={VIDEO.fps}
        compositionWidth={CANVAS.story.width}
        compositionHeight={CANVAS.story.height}
        style={{ width: '100%', height: '100%' }}
        controls={!quiet}
        clickToPlay={!quiet}
        autoPlay={!still}
        initialFrame={still ? Math.min(VIDEO.fps * 4, durationInFrames - 1) : 0}
        loop
        acknowledgeRemotionLicense
      />
    </div>
  );
}
