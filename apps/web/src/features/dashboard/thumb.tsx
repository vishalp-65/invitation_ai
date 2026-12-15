'use client';

import { getEventType } from '@cardai/shared';
import { clsx } from 'clsx';
import Image from 'next/image';
import { useState } from 'react';
import type { EventSummary } from './event-summary';

// ---------------------------------------------------------------- Card

export function Thumb({
  e,
  sizes,
  className,
  eager,
  fit = 'cover',
}: {
  e: EventSummary;
  sizes: string;
  className?: string;
  eager?: boolean;
  fit?: 'cover' | 'contain';
}) {
  const [broken, setBroken] = useState(false);
  const builtIn = !e.templateId.startsWith('adm-');
  return builtIn && !broken ? (
    <Image
      src={`/showcase/${e.templateId}.jpg`}
      alt=""
      width={432}
      height={768}
      sizes={sizes}
      loading={eager ? 'eager' : undefined}
      onError={() => setBroken(true)}
      className={clsx(fit === 'contain' ? 'object-contain' : 'object-cover object-top', className)}
    />
  ) : (
    <div
      className={clsx('grid aspect-[9/16] place-items-center bg-mist text-4xl', className)}
      aria-hidden
    >
      {getEventType(e.type).emoji}
    </div>
  );
}
