import type { UserRole } from '@cardai/shared';
import type { UserRow } from './types';

export const ROLE_TONE: Record<UserRole, 'neutral' | 'info' | 'warn' | 'good'> = { user: 'neutral', designer: 'info', agent: 'good', admin: 'warn' };
export const ROLE_LABEL: Record<UserRole, string> = { user: 'Customer', designer: 'Designer', agent: 'Agent', admin: 'Admin' };

export function Avatar({ u }: { u: Pick<UserRow, 'name' | 'email' | 'avatarUrl'> }) {
  return u.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={u.avatarUrl} alt="" loading="lazy" decoding="async" className="size-9 shrink-0 rounded-full object-cover" referrerPolicy="no-referrer" />
  ) : (
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/[0.07] text-xs font-medium text-primary">{(u.name ?? u.email ?? '?').slice(0, 1).toUpperCase()}</span>
  );
}
