'use client';

import type { DesignPage, TemplateDefinition } from '@cardai/shared';
import { clsx } from 'clsx';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useState } from 'react';

const LiveCover = dynamic(() => import('./live-cover').then((m) => m.LiveCover), { loading: () => <div className="skeleton size-full !rounded-none" /> });

export function coverOf(doc: NonNullable<TemplateDefinition['doc']>): DesignPage {
  return doc.pages.find((p) => p.id === 'cover') ?? doc.pages[0]!;
}

/**
 * 9:16 template thumbnail. Built-in templates use the pre-rendered showcase JPEG; templates
 * published from the editor (no JPEG) render their cover page live.
 */
export function TemplateCover({ id, name, coverPage, className, sizes = '160px', eager }: { id: string; name: string; coverPage?: unknown; className?: string; sizes?: string; eager?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (coverPage) {
    return (
      <div className={clsx('aspect-[9/16] w-full overflow-hidden bg-mist', className)}>
        <LiveCover page={coverPage as DesignPage} />
      </div>
    );
  }
  if (broken) return <div className={clsx('grid aspect-[9/16] w-full place-items-center bg-mist p-2 text-center text-xs text-ink-soft', className)}>{name}</div>;
  // While the picture loads, a shimmer with the design's name (not an empty dark box).
  return (
    <div className="skeleton relative aspect-[9/16] w-full overflow-hidden !rounded-none">
      <span className="absolute inset-0 grid place-items-center p-2 text-center text-xs text-ink-soft/70" aria-hidden>
        {name}
      </span>
      <Image
        src={`/showcase/${id}.jpg`}
        alt={`${name} invitation design`}
        width={432}
        height={768}
        sizes={sizes}
        loading={eager ? 'eager' : undefined}
        onError={() => setBroken(true)}
        className={clsx('relative aspect-[9/16] w-full object-cover', className)}
      />
    </div>
  );
}
