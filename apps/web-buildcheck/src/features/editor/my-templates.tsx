'use client';

import { useL } from '@/lib/use-l';
import { BLANK_TEMPLATE_ID, coverPageIndex, type UserTemplateDto } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookmarkPlus, Trash2 } from 'lucide-react';
import { LoadError } from '@/components/ui/load-error';
import { useMemo } from 'react';
import { toast } from 'sonner';
import { confirmDialog } from '@/components/ui/confirm';
import { DesignView } from '@/components/design/design-view';
import { tip } from '@/components/ui/tooltip';
import { api } from '@/lib/api';
import { MY_TEMPLATES_KEY } from './header-actions';
import { useEditor } from './store';
import type { PanelProps } from './panel-props';

/** Designs the host saved for reuse. */
export function MyTemplates({ event, data, close }: Pick<PanelProps, 'event' | 'data' | 'close'>) {
  const L = useL();
  const qc = useQueryClient();
  const { data: mine, isLoading, isError, refetch } = useQuery({
    queryKey: MY_TEMPLATES_KEY,
    queryFn: () => api<{ items: UserTemplateDto[] }>('/me/templates'),
    select: (d) => d.items,
  });
  // Same kind of invitation first.
  const items = useMemo(
    () =>
      [...(mine ?? [])].sort(
        (a, b) => Number(b.eventType === event.type) - Number(a.eventType === event.type),
      ),
    [mine, event.type],
  );

  async function remove(t: UserTemplateDto) {
    if (
      !(await confirmDialog({
        title: L('Delete “{name}”?', { name: t.name }),
        confirmLabel: L('Delete'),
        cancelLabel: L('Cancel'),
        danger: true,
      }))
    )
      return;
    qc.setQueryData<{ items: UserTemplateDto[] }>(MY_TEMPLATES_KEY, (cur) =>
      cur ? { items: cur.items.filter((x) => x.id !== t.id) } : cur,
    );
    try {
      await api(`/me/templates/${t.id}`, { method: 'DELETE' });
      toast.success(L('Deleted “{name}”', { name: t.name }));
    } catch {
      toast.error(L('Could not delete. Try again.'));
      void qc.invalidateQueries({ queryKey: MY_TEMPLATES_KEY });
    }
  }

  if (isLoading)
    return (
      <div className="grid grid-cols-2 gap-3">
        {[0, 1].map((i) => (
          <div key={i} className="skeleton aspect-[9/16]" />
        ))}
      </div>
    );
  if (isError && !mine) return <LoadError className="!py-8" onRetry={refetch} />;
  if (!items.length)
    return (
      <div className="rounded-xl border border-dashed border-ink/10 p-5 text-center text-sm text-ink-soft">
        <BookmarkPlus className="mx-auto mb-2 size-6" />
        Nothing saved yet. Use <strong>{L('More → Save as my template')}</strong> to reuse a design
        you love.
      </div>
    );
  return (
    <ul className="grid grid-cols-2 gap-3">
      {items.map((t) => (
        <li key={t.id} className="group relative">
          <button
            type="button"
            onClick={() => {
              const cur = useEditor.getState().doc;
              useEditor
                .getState()
                // Keep the current template for "reset", except across a blank canvas: paid checks
                // judge a `blank` design on all its content, so the id must follow the design applied.
                .replace({
                  ...t.design,
                  templateId: cur && cur.templateId !== BLANK_TEMPLATE_ID && t.design.templateId !== BLANK_TEMPLATE_ID ? cur.templateId : t.design.templateId,
                });
              toast.success(L('Using “{name}”', { name: t.name }), {
                action: { label: L('Undo'), onClick: () => useEditor.getState().undo() },
              });
              close();
            }}
            className="block w-full overflow-hidden rounded-lg bg-mist"
            aria-label={L('Use “{name}”', { name: t.name })}
          >
            <DesignView
              page={t.design.pages[coverPageIndex(t.design)]!}
              data={data}
              language={event.language}
              lazy
            />
          </button>
          <p className="mt-1.5 truncate pr-7 text-sm font-medium">{t.name}</p>
          <button
            type="button"
            onClick={() => void remove(t)}
            {...tip(L('Delete template'))}
            className="absolute bottom-0 right-0 grid size-7 touch:size-9 place-items-center rounded-lg text-ink-soft hover:bg-sindoor/10 hover:text-sindoor"
          >
            <Trash2 className="size-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}
