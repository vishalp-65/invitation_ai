'use client';

import { getEventType } from '@cardai/shared';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

/** An occasion's name in the host's language ("Wedding"), from its event type. */
export function useOccasionName() {
  const t = useTranslations('create');
  return useCallback((type: string) => (t.has(`occ.${type}`) ? t(`occ.${type}`) : getEventType(type).label.split(' / ')[0]!), [t]);
}
