import { createContext, useContext, type ComponentType } from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';

/** The size a composition is laid out at, when that differs from the output (see `fixedFrame`). */
const FrameSize = createContext<{ width: number; height: number } | null>(null);

/** The size to lay things out at: the composition's, or the fixed frame it is scaled from. */
export function useFrameSize(): { width: number; height: number } {
  const config = useVideoConfig();
  return useContext(FrameSize) ?? config;
}

/**
 * Compositions laid out in fixed 1080x1920 pixels, rendered at whatever size the composition is
 * (half size for previews) by scaling the whole frame. Cheaper than Remotion's `scale` below 1.
 */
export function fixedFrame<P extends object>(C: ComponentType<P>, w = 1080, h = 1920): ComponentType<P> {
  return function Scaled(props: P) {
    const { width } = useVideoConfig();
    if (width === w) return <C {...props} />;
    return (
      <AbsoluteFill style={{ overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transform: `scale(${width / w})`, transformOrigin: '0 0' }}>
          <FrameSize.Provider value={{ width: w, height: h }}>
            <C {...props} />
          </FrameSize.Provider>
        </div>
      </AbsoluteFill>
    );
  };
}

/**
 * Tiled diagonal "PREVIEW" over the whole frame: the automatic low-quality previews are for
 * looking at in the app, not for sharing, so a screenshot of one is not a usable invitation.
 * Full-quality files (made when the user shares or downloads) never carry it.
 */
export function PreviewMark({ text = 'PREVIEW · noyta.in' }: { text?: string }) {
  const { width, height } = useFrameSize();
  const u = width / 1080;
  const rows = Math.ceil(height / (260 * u)) + 4;
  return (
    <AbsoluteFill style={{ overflow: 'hidden', pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: -width * 0.5,
          top: -height * 0.25,
          width: width * 2,
          height: height * 1.5,
          transform: 'rotate(-28deg)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-around',
        }}
      >
        {Array.from({ length: rows }, (_, i) => (
          <div
            key={i}
            style={{
              whiteSpace: 'nowrap',
              fontFamily: 'sans-serif',
              fontWeight: 800,
              fontSize: 64 * u,
              letterSpacing: '0.12em',
              color: 'rgba(255,255,255,0.22)',
              textShadow: `0 0 ${3 * u}px rgba(0,0,0,0.35)`,
              marginLeft: (i % 2) * 220 * u,
            }}
          >
            {Array.from({ length: 6 }, () => text).join('     ')}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
}
