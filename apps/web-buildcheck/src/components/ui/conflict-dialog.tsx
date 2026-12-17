'use client';

import { Laptop, Smartphone } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { useL } from '@/lib/use-l';

/** Asked when the card or website was saved from another device since this one last synced. */
export function ConflictDialog({ open, hasOther, onResolve }: { open: boolean; /** The other copy is here to switch to. */ hasOther: boolean; onResolve: (c: 'mine' | 'theirs') => void }) {
  const L = useL();
  return (
    <Dialog open={open} onClose={() => undefined} title={L('This design changed on another device')}>
      <div className="flex flex-col gap-3 p-6">
        <p className="text-sm text-ink-soft">{L('It was saved somewhere else while you were editing here. Which copy should we keep?')}</p>
        <button type="button" onClick={() => onResolve('mine')} className="flex h-12 items-center justify-center gap-2 rounded-lg bg-primary font-medium text-on-primary hover:bg-primary-hover">
          <Smartphone className="size-4" /> {L('Keep this copy')}
        </button>
        {hasOther && (
          <button type="button" onClick={() => onResolve('theirs')} className="flex h-12 items-center justify-center gap-2 rounded-lg border border-ink/15 font-medium hover:border-ink/40">
            <Laptop className="size-4" /> {L('Use the other saved copy')}
          </button>
        )}
        <p className="text-xs text-ink-soft">{L('The copy you don’t keep is replaced. You can still undo changes in this editor.')}</p>
      </div>
    </Dialog>
  );
}
