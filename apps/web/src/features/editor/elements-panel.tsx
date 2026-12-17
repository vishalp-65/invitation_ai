'use client';

import { useL } from '@/lib/use-l';
import {
  DESIGN_W,
  PREMIUM_ART_ASSETS,
  type ShapeElement,
  type DesignElement,
} from '@cardai/shared';
import { ASSETS, STICKERS, type Sticker, type StickerCategory } from '@cardai/templates';
import { useState } from 'react';
import { Seg, useOnVisible } from './controls';
import { newId, useEditor } from './store';
import { FramesGrid, PaintedArtGrid, PathShapes } from './scratch-panels';
import { ProMark } from './paid-ui';
import { QrSettingsCard } from '@/features/event/qr-settings';
import type { PanelProps } from './panel-props';
import { openCanvasHeight, place } from './place';

type ElementTab = StickerCategory | 'shapes' | 'frames' | 'painted' | 'qr';
const CATS: Array<{ v: ElementTab; label: string }> = [
  { v: 'shapes', label: 'Shapes' },
  { v: 'frames', label: 'Photo frames' },
  { v: 'painted', label: 'Painted' },
  { v: 'wedding', label: 'Wedding' },
  { v: 'religious', label: 'Sacred' },
  { v: 'kids', label: 'Kids' },
  { v: 'festival', label: 'Festivals' },
  { v: 'travel', label: 'Travel' },
  { v: 'business', label: 'Party' },
  { v: 'ornament', label: 'Ornaments' },
  { v: 'qr', label: 'QR & map' },
];

function StickerPreview({ sticker, size }: { sticker: Sticker; size: number }) {
  const def = ASSETS[sticker.asset]!;
  const [show, setShow] = useState(false);
  const ref = useOnVisible<HTMLDivElement>(() => setShow(true));
  const nw = 220;
  const nh = nw / def.aspect;
  const k = Math.min(size / nw, size / nh);
  return (
    <div
      ref={ref}
      className="grid place-items-center overflow-hidden"
      style={{ width: size, height: size }}
    >
      {show && (
        <div style={{ width: nw * k, height: nh * k }}>
          <div style={{ width: nw, height: nh, transform: `scale(${k})`, transformOrigin: '0 0' }}>
            {def.render({
              w: nw,
              h: nh,
              c: sticker.colors ?? def.colors,
              opts: sticker.opts ?? {},
              t: 0,
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function ElementsPanel({ close, pickImage, event }: PanelProps) {
  const L = useL();
  const [cat, setCat] = useState<ElementTab>(() => (useEditor.getState().doc?.templateId === 'blank' ? 'shapes' : 'wedding'));
  const addSticker = (s: Sticker) => {
    const def = ASSETS[s.asset]!;
    const w = s.w;
    const h = w / def.aspect;
    place({
      id: newId('a'),
      type: 'art',
      asset: s.asset,
      x: (DESIGN_W - w) / 2,
      y: Math.max(0, (openCanvasHeight() - h) / 2),
      w,
      h,
      rot: 0,
      opacity: 1,
      colors: s.colors ?? def.colors,
      opts: s.opts,
    } as DesignElement);
    close();
  };
  const addShape = (shape: ShapeElement['shape'], o: Record<string, unknown> = {}) => {
    const w = (o.w as number | undefined) ?? (shape === 'line' ? 600 : 500);
    const h = (o.h as number | undefined) ?? (shape === 'line' ? 4 : shape === 'ellipse' ? 500 : 340);
    place({
      id: newId('s'),
      type: 'shape',
      shape,
      x: (DESIGN_W - w) / 2,
      y: (openCanvasHeight() - h) / 2,
      w,
      h,
      rot: 0,
      opacity: 1,
      fill: '#C9973F',
      fillOpacity: 1,
      stroke: null,
      strokeW: 0,
      radius: 0,
      ...o,
    } as DesignElement);
    close();
  };
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <Seg label={L('Sticker group')} value={cat} onChange={setCat} options={CATS} scroll />
      </div>
      {cat === 'frames' ? (
        <FramesGrid pickImage={pickImage} close={close} />
      ) : cat === 'painted' ? (
        <PaintedArtGrid close={close} />
      ) : cat === 'qr' ? (
        <div className="flex flex-col gap-3">
          <QrSettingsCard event={event} />
          <p className="text-xs text-ink-soft">{L('For the venue, date or names as text that updates everywhere, use Text → Add an event detail.')}</p>
        </div>
      ) : cat === 'shapes' ? (
        <div className="grid grid-cols-3 gap-3">
          <PathShapes add={addShape} />
          {[
            {
              label: 'Panel',
              node: <div className="h-12 w-16 rounded-lg bg-[#FFF8EC] ring-2 ring-[#C9973F]" />,
              run: () =>
                addShape('rect', {
                  fill: '#FFF8EC',
                  fillOpacity: 0.92,
                  stroke: '#C9973F',
                  strokeW: 4,
                  radius: 36,
                }),
            },
            {
              label: 'Square',
              node: <div className="size-12 bg-[#C9973F]" />,
              run: () => addShape('rect'),
            },
            {
              label: 'Circle',
              node: <div className="size-12 rounded-full bg-[#C9973F]" />,
              run: () => addShape('ellipse'),
            },
            {
              label: 'Line',
              node: <div className="h-1 w-16 rounded bg-[#C9973F]" />,
              run: () => addShape('line'),
            },
            {
              label: 'Ring',
              node: <div className="size-12 rounded-full ring-4 ring-[#C9973F]" />,
              run: () => addShape('ellipse', { fill: null, stroke: '#C9973F', strokeW: 8 }),
            },
            {
              label: 'Frame',
              node: <div className="h-12 w-10 ring-2 ring-[#C9973F]" />,
              run: () =>
                addShape('rect', {
                  fill: null,
                  stroke: '#C9973F',
                  strokeW: 5,
                  w: 700,
                  h: 1100,
                  x: 190,
                  y: 410,
                }),
            },
          ].map((s) => (
            <button
              key={L(s.label)}
              type="button"
              onClick={s.run}
              className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border border-ink/10 bg-ink/[0.02] text-xs font-medium hover:border-ink/40"
            >
              {s.node}
              {L(s.label)}
            </button>
          ))}
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-2.5">
          {STICKERS.filter((s) => s.category === cat).map((s) => (
            <li key={s.id} className="relative">
              {PREMIUM_ART_ASSETS.has(s.asset) && <ProMark className="absolute right-1.5 top-1.5 z-[1]" />}
              <button
                type="button"
                onClick={() => addSticker(s)}
                title={L(s.label)}
                className="flex w-full flex-col items-center gap-1 rounded-lg border border-ink/10 bg-ink/[0.02] p-1.5 hover:border-ink/40"
              >
                <StickerPreview sticker={s} size={84} />
                <span className="w-full truncate text-center text-[0.7rem] font-medium text-ink-soft">
                  {L(s.label)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
