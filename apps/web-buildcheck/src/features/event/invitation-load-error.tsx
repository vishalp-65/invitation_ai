'use client';

import { useTranslations } from 'next-intl';
import { ButtonLink } from '@/components/ui/button';
import { LoadError } from '@/components/ui/load-error';
import { ApiError } from '@/lib/api';

/**
 * An invitation that could not be opened. "Not found" only when the API said so: a dropped
 * connection must not tell hosts their invitation is gone.
 */
export function InvitationLoadError({ error, onRetry }: { error: unknown; onRetry: () => unknown }) {
  const t = useTranslations('editor');
  const te = useTranslations('event');
  if (!(error instanceof ApiError && [400, 403, 404].includes(error.status))) return <LoadError onRetry={onRetry} className="m-4 sm:m-8" />;
  return (
    <div role="alert" className="px-6 py-16 text-center">
      <p className="text-lg">{t('notFound')}</p>
      <ButtonLink href="/dashboard" variant="line" size="sm" className="mt-5">
        {te('back')}
      </ButtonLink>
    </div>
  );
}
