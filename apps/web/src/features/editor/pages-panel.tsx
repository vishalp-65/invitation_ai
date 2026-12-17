'use client';

import { useL } from '@/lib/use-l';
import { designHeight } from '@cardai/shared';
import { clsx } from 'clsx';
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react';
import { DesignView } from '@/components/design/design-view';
import { useEditor } from './store';
import { CanvasSizePicker } from './scratch-panels';
import { FreeMeter } from './paid-ui';
import type { PanelProps } from './panel-props';

export function PagesPanel({ data, event }: PanelProps) {
  const L = useL();
  const doc = useEditor((s) => s.doc);
  const pageIdx = useEditor((s) => s.page);
  const s = useEditor.getState;
  if (!doc) return null;
  return (
    <div className="flex flex-col gap-3 p-4">
      <CanvasSizePicker />
      <h3 className="kicker mt-1">{L('Pages')}</h3>
      <FreeMeter kind="pages" features={event.features} />
      <ul className="grid grid-cols-3 gap-3 max-sm:grid-cols-2">
        {doc.pages.map((p, i) => (
          <li key={p.id} className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => s().setPage(i)}
              className={clsx(
                'overflow-hidden rounded-lg ring-offset-2',
                i === pageIdx ? 'ring-2 ring-ink' : 'ring-1 ring-hairline',
              )}
              aria-label={L('Page {n}', { n: i + 1 })}
            >
              <DesignView page={p} data={data} language={event.language} height={designHeight(doc)} lazy />
            </button>
            <div className="flex items-center justify-between text-ink-soft">
              <span className="text-xs font-medium">{i + 1}</span>
              <span className="flex">
                <button
                  type="button"
                  aria-label={L('Move earlier')}
                  className="grid size-7 place-items-center rounded-md hover:bg-ink/[0.04] touch:size-10 disabled:opacity-30"
                  disabled={i === 0}
                  onClick={() => s().movePage(i, -1)}
                >
                  <ArrowUp className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={L('Move later')}
                  className="grid size-7 place-items-center rounded-md hover:bg-ink/[0.04] touch:size-10 disabled:opacity-30"
                  disabled={i === doc.pages.length - 1}
                  onClick={() => s().movePage(i, 1)}
                >
                  <ArrowDown className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={L('Delete page')}
                  className="grid size-7 place-items-center rounded-md text-sindoor touch:size-10 hover:bg-sindoor/10 disabled:opacity-30"
                  disabled={doc.pages.length <= 1}
                  onClick={() => s().deletePage(i)}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </span>
            </div>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={doc.pages.length >= 8}
          onClick={() => s().addPage('blank')}
          className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-ink/10 bg-ink/[0.02] font-medium disabled:opacity-40"
        >
          <Plus className="size-4" /> {L('Add page')}
        </button>
        <button
          type="button"
          disabled={doc.pages.length >= 8}
          onClick={() => s().addPage('duplicate')}
          className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-ink/10 bg-ink/[0.02] font-medium disabled:opacity-40"
        >
          <Copy className="size-4" /> {L('Duplicate')}
        </button>
      </div>
    </div>
  );
}
