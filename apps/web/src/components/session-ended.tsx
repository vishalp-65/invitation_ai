'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { SESSION_ENDED_EVENT } from '@/lib/api';
import { qk } from '@/lib/hooks';
import { setSessionHint } from '@/lib/session-hint';
import { useL } from '@/lib/use-l';

/** Where to sign in again and come straight back. */
export function signInAgainHref(): string {
  const here = `${location.pathname}${location.search}`;
  const next = here.startsWith('/login') || here.startsWith('/signup') ? '' : `&next=${encodeURIComponent(here)}`;
  return `/login?reason=expired${next}`;
}

/**
 * Shown when a signed-in session really ended (signed out on another device, account disabled, or
 * away longer than 60 days). Network blips never get here: those are retried quietly.
 */
export function SessionEndedNotice() {
  const qc = useQueryClient();
  const L = useL();
  useEffect(() => {
    const onEnded = () => {
      setSessionHint(false);
      qc.setQueryData(qk.me, null);
      toast(L('You were signed out'), {
        id: 'session-ended',
        description: L('Sign in again to pick up where you left off.'),
        duration: Infinity,
        action: { label: L('Sign in'), onClick: () => location.assign(signInAgainHref()) },
      });
    };
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
  }, [qc, L]);
  return null;
}
