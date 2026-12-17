import { tierAtLeast, type SiteTier } from '@cardai/shared';
import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { Chip } from '@/components/ui/field';

/** A choice that shows a lock while the plan does not include it. */
export function TierChip({
  selected,
  need,
  tier,
  onClick,
  children,
}: {
  selected: boolean;
  need: SiteTier;
  tier: SiteTier;
  onClick: () => void;
  children: ReactNode;
}) {
  const locked = !tierAtLeast(tier, need);
  return (
    <Chip selected={selected} onClick={onClick}>
      {children}
      {locked && (
        <Lock
          className="ml-1 inline size-3 opacity-60"
          aria-label={need === 'royale' ? 'Site Royale' : 'Site Premium'}
        />
      )}
    </Chip>
  );
}
