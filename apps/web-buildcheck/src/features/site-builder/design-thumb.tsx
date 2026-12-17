'use client';

import { LookThumb } from '@/features/site/photo-look';
import { LayoutPoster } from '@/components/invite/layout-poster';
import { getSiteDesign } from '@cardai/shared';
import { SceneLayer } from '@cardai/templates/scenes';
import { Check, Lock } from 'lucide-react';

/** Thumbnail of a design: its four scene layers stacked, name on top. */
export function DesignThumb({
  id,
  selected,
  locked,
  onClick,
}: {
  id: string;
  selected: boolean;
  locked: boolean;
  onClick: () => void;
}) {
  const d = getSiteDesign(id);
  if (!d) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`group relative aspect-[3/4] overflow-hidden rounded-[var(--radius-card)] border text-left ${selected ? 'border-2 border-accent' : 'border-ink/10'}`}
    >
      {d.layout ? (
        <LayoutPoster design={d} />
      ) : d.look ? (
        <LookThumb lookId={d.look} />
      ) : (
        (['sky', 'far', 'mid', 'near'] as const).map((l) => (
          <SceneLayer key={l} design={d} layer={l} lite time={0} />
        ))
      )}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 pb-1.5 pt-6 text-white">
        <span className="block text-sm font-medium leading-tight">{d.name}</span>
        <span className="block text-[11px] leading-tight opacity-80">{d.region}</span>
      </span>
      {selected && (
        <Check
          className="absolute right-1.5 top-1.5 size-5 rounded-full bg-accent p-0.5 text-on-rani"
          aria-hidden
        />
      )}
      {d.isNew && !selected && (
        <span className="absolute right-1.5 top-1.5 rounded-full bg-accent px-1.5 py-0.5 text-[11px] font-medium uppercase text-on-rani">
          New
        </span>
      )}
      {locked && (
        <Lock
          className="absolute left-1.5 top-1.5 size-5 rounded-full bg-black/50 p-1 text-white"
          aria-label="Site Premium"
        />
      )}
    </button>
  );
}
