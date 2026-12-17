'use client';

import { clsx } from 'clsx';
import type { CSSProperties, ReactNode } from 'react';
import { useScreenshotGuard } from '@/lib/use-screenshot-guard';

const noSave: CSSProperties = { WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none', containerType: 'inline-size' };
const block = (e: { preventDefault: () => void }) => e.preventDefault();

/**
 * A live, unsaved demo of a card or video (create flow, design picker, the invitation's preview):
 * a small "noyta · preview" corner mark and one very faint diagonal line, so the design stays easy
 * to judge but a screenshot is not a clean invitation. Blurs while the page is in the background
 * or a screenshot shortcut is pressed, and blocks right-click / long-press save and printing.
 *
 * `marked: false` (a paid invitation, whose clean files are already theirs) drops the marks and
 * the blur, keeping only the wrapper.
 */
export function DemoGuard({ children, marked = true, className, interactive = false }: { children: ReactNode; marked?: boolean; className?: string; interactive?: boolean }) {
  const hidden = useScreenshotGuard(marked);
  if (!marked) return <div className={className}>{children}</div>;
  return (
    <div className={clsx('relative select-none print:invisible', className)} style={noSave} onContextMenu={block} onDragStart={block} onCopy={block}>
      <div className={clsx('transition-[filter] duration-150', hidden && 'blur-2xl', !interactive && 'pointer-events-none')}>{children}</div>
      <DemoMark />
    </div>
  );
}

/** The marks alone (sized from the card's width via container units). */
export function DemoMark() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      <span
        className="absolute left-1/2 top-1/2 whitespace-nowrap font-sans font-medium tracking-[0.22em]"
        // Faint on purpose: people judge the design here. Strong marks stay on free downloaded files only.
        style={{ fontSize: '5cqw', transform: 'translate(-50%, -50%) rotate(-28deg)', color: 'rgba(255,255,255,0.1)', textShadow: '0 0 1px rgba(0,0,0,0.1)' }}
      >
        PREVIEW · noyta
      </span>
      <span
        className="absolute rounded-full font-sans font-medium tracking-wide text-white"
        style={{ right: '3cqw', bottom: '3cqw', fontSize: '2.8cqw', padding: '0.8cqw 2.4cqw', background: 'rgba(0,0,0,0.38)' }}
      >
        noyta · preview
      </span>
    </div>
  );
}
