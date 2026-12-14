'use client';

import { SECTION_INFO, SECTION_TIER, tierAtLeast, type SiteDoc, type SiteTier } from '@cardai/shared';
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, GripVertical, Lock, Plus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

/**
 * The page's sections: tap to edit, drag the grip (mouse or finger) to reorder, eye to hide.
 * While dragging only a local order changes; the document gets one move on release.
 */
export function SectionsList({
  doc,
  tier,
  selected,
  onSelect,
  onMove,
  onToggle,
  onDuplicate,
  onDelete,
  onAdd,
}: {
  doc: SiteDoc;
  tier: SiteTier;
  selected: string | null;
  onSelect: (id: string) => void;
  onMove: (from: number, to: number) => void;
  onToggle: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
}) {
  const items = useRef(new Map<string, HTMLLIElement>());
  const [drag, setDrag] = useState<{ id: string; order: string[] } | null>(null);
  const ids = drag?.order ?? doc.sections.map((s) => s.id);
  const byId = new Map(doc.sections.map((s) => [s.id, s]));

  const startDrag = (e: React.PointerEvent, id: string) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ id, order: doc.sections.map((s) => s.id) });
  };
  const moveDrag = (e: React.PointerEvent) => {
    if (!drag) return;
    const y = e.clientY;
    let target = drag.order.length - 1;
    for (let i = 0; i < drag.order.length; i++) {
      const r = items.current.get(drag.order[i]!)?.getBoundingClientRect();
      if (r && y < r.top + r.height / 2) {
        target = i;
        break;
      }
    }
    const from = drag.order.indexOf(drag.id);
    if (target === from) return;
    const order = [...drag.order];
    order.splice(from, 1);
    order.splice(target, 0, drag.id);
    setDrag({ ...drag, order });
  };
  const endDrag = () => {
    if (!drag) return;
    const from = doc.sections.findIndex((s) => s.id === drag.id);
    const to = drag.order.indexOf(drag.id);
    setDrag(null);
    if (from !== to) onMove(from, to);
  };

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-1.5">
        {ids.map((id, i) => {
          const s = byId.get(id);
          if (!s) return null;
          const needs = SECTION_TIER[s.type];
          const lockedHere = !tierAtLeast(tier, needs);
          const dragging = drag?.id === id;
          return (
            <li
              key={id}
              ref={(el) => {
                if (el) items.current.set(id, el);
                else items.current.delete(id);
              }}
              className={`group flex items-center gap-0.5 rounded-xl border p-1 transition-colors ${dragging ? 'z-10 border-[#7B61FF] bg-surface ring-2 ring-[#7B61FF]/30' : selected === id ? 'border-ink/60 bg-surface' : 'border-ink/10 bg-surface-2'} ${s.hidden ? 'opacity-60' : ''}`}
            >
              <button
                type="button"
                aria-label={`Drag to reorder ${s.title || SECTION_INFO[s.type].label}`}
                className="grid h-10 w-7 shrink-0 cursor-grab touch-none touch:w-9 place-items-center rounded-lg text-ink-soft hover:bg-ink/[0.05] active:cursor-grabbing"
                onPointerDown={(e) => startDrag(e, id)}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
              >
                <GripVertical className="size-4" aria-hidden />
              </button>
              <button type="button" className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left" onClick={() => onSelect(id)}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{s.title || SECTION_INFO[s.type].label}</span>
                  {s.audience.length > 0 && <span className="block truncate text-xs text-ink-soft">Only: {s.audience.join(', ')}</span>}
                </span>
                {lockedHere && <Lock className="size-3.5 shrink-0 text-ink-soft" aria-label={`Needs ${needs}`} />}
              </button>
              <span className="flex shrink-0 items-center">
                <Button size="icon" variant="quiet" aria-label="Move up" disabled={i === 0} onClick={() => onMove(i, i - 1)} className="max-sm:hidden">
                  <ArrowUp className="size-4" />
                </Button>
                <Button size="icon" variant="quiet" aria-label="Move down" disabled={i === ids.length - 1} onClick={() => onMove(i, i + 1)} className="max-sm:hidden">
                  <ArrowDown className="size-4" />
                </Button>
                <Button size="icon" variant="quiet" aria-label={s.hidden ? 'Show section' : 'Hide section'} onClick={() => onToggle(id)}>
                  {s.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </Button>
                {s.type !== 'hero' && (
                  <>
                    <Button size="icon" variant="quiet" aria-label="Duplicate section" onClick={() => onDuplicate(id)}>
                      <Copy className="size-4" />
                    </Button>
                    <Button size="icon" variant="danger" aria-label="Delete section" onClick={() => onDelete(id)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <Button variant="line" onClick={onAdd}>
        <Plus className="size-4" /> Add section
      </Button>
    </div>
  );
}
