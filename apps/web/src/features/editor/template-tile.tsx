'use client';

import type { TemplateDefinition } from '@cardai/shared';
import { clsx } from 'clsx';
import Image from 'next/image';
import { coverOf, TemplateCover } from '@/components/invite/template-cover';
import { useState } from 'react';

export function TemplateTile({
  name,
  variants,
  current,
  onPick,
}: {
  name: string;
  variants: TemplateDefinition[];
  current?: string;
  onPick: (t: TemplateDefinition) => void;
}) {
  const [i, setI] = useState(
    Math.max(
      0,
      variants.findIndex((v) => v.id === current),
    ),
  );
  const t = variants[i] ?? variants[0]!;
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(t)}
        className={clsx(
          'block w-full overflow-hidden rounded-lg bg-mist ring-offset-2',
          t.id === current && 'ring-2 ring-ink',
        )}
      >
        {t.doc ? (
          <TemplateCover id={t.id} name={t.name} coverPage={coverOf(t.doc)} />
        ) : (
          <Image
            src={`/showcase/${t.id}.jpg`}
            alt={t.name}
            width={216}
            height={384}
            sizes="160px"
            className="skeleton aspect-[9/16] w-full object-cover"
          />
        )}
      </button>
      <p className="mt-1.5 truncate text-sm font-medium">{name}</p>
      {variants.length > 1 && (
        <div className="mt-1 flex flex-wrap gap-1.5 touch:gap-2">
          {variants.map((v, k) => (
            <button
              key={v.id}
              type="button"
              aria-label={v.family?.variant ?? v.name}
              aria-pressed={k === i}
              onClick={() => setI(k)}
              className="hit relative size-5 rounded-full border-2 border-white touch:size-7 shadow-[0_0_0_1px_var(--color-line)] aria-pressed:shadow-[0_0_0_2px_var(--color-ink)]"
              style={{
                background: `linear-gradient(135deg, ${v.theme.palette.background} 55%, ${v.theme.palette.primary} 55%)`,
              }}
            />
          ))}
        </div>
      )}
    </li>
  );
}
