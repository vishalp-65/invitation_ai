'use client';

import { useL } from '@/lib/use-l';
import { displayText, type DesignElement } from '@cardai/shared';
import { ASSETS } from '@cardai/templates';
import { clsx } from 'clsx';
import { Eye, EyeOff, Group, Lock, Unlock } from 'lucide-react';
import { currentPage, useEditor } from './store';
import type { PanelProps } from './panel-props';

export function LayersPanel({ data }: PanelProps) {
  const L = useL();
  const page = useEditor((s) => currentPage(s));
  const selection = useEditor((s) => s.selection);
  const s = useEditor.getState;
  if (!page) return null;
  const label = (e: DesignElement) =>
    e.type === 'text'
      ? displayText(e, data) || L('Text')
      : e.type === 'art'
        ? L(ASSETS[e.asset]?.label ?? 'Artwork')
        : e.type === 'image'
          ? L('Photo')
          : e.shape === 'line'
            ? L('Line')
            : L('Shape');
  return (
    <div className="flex flex-col p-2">
      <p className="px-2 pb-2 text-xs text-ink-soft">
        {L('Tick layers to select several, then group, align or move them together.')}
      </p>
      <ul className="flex flex-col">
        {[...page.elements].reverse().map((e) => (
          <li
            key={e.id}
            className={clsx(
              'flex items-center gap-1 rounded-lg pl-1 pr-1',
              selection.includes(e.id) && 'bg-mist',
            )}
          >
            <input
              type="checkbox"
              checked={selection.includes(e.id)}
              disabled={e.locked}
              onChange={() => s().select(e.id, { add: true, solo: true })}
              aria-label={L('Select {name}', { name: label(e) })}
              className="size-4 shrink-0 accent-[var(--color-primary)] touch:mx-1.5 touch:size-5"
            />
            <button
              type="button"
              onClick={() => s().select(e.id)}
              className={clsx(
                'h-11 min-w-0 flex-1 truncate px-2 text-left text-sm',
                e.hidden && 'opacity-40',
              )}
            >
              {e.group && (
                <Group
                  className="mr-1.5 inline size-3.5 align-[-2px] text-ink-soft"
                  aria-label={L('Grouped')}
                />
              )}
              {label(e)}
            </button>
            <button
              type="button"
              aria-label={e.hidden ? L('Show') : L('Hide')}
              className="grid size-9 place-items-center rounded-lg hover:bg-surface"
              onClick={() => s().update(e.id, { hidden: !e.hidden })}
            >
              {e.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
            <button
              type="button"
              aria-label={e.locked ? L('Unlock') : L('Lock')}
              className="grid size-9 place-items-center rounded-lg hover:bg-surface"
              onClick={() => s().update(e.id, { locked: !e.locked })}
            >
              {e.locked ? <Lock className="size-4" /> : <Unlock className="size-4 text-ink-soft" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
