import type { Database } from '@cardai/db';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { AdminGuard, AdminScopes } from './admin-access.js';

// The real module reads the server's environment on import; the guard only needs its DB token.
vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB') }));

type Row = { role: string; disabledAt: Date | null; scopes: string[] | null };

function check(row: Row | undefined, user: object | undefined, handler: () => void = () => undefined) {
  const db = { select: () => ({ from: () => ({ where: async () => (row ? [row] : []) }) }) } as unknown as Database;
  const ctx = { switchToHttp: () => ({ getRequest: () => ({ user }) }), getHandler: () => handler, getClass: () => class {} } as unknown as ExecutionContext;
  return new AdminGuard(db, new Reflector()).canActivate(ctx);
}

const admin: Row = { role: 'admin', disabledAt: null, scopes: null };
const me = { id: 'u1', role: 'admin' };

describe('AdminGuard', () => {
  it('lets a signed-in admin straight in, with no second code', async () => {
    await expect(check(admin, me)).resolves.toBe(true);
  });

  it('refuses everyone else, whatever their token says', async () => {
    await expect(check(admin, undefined)).rejects.toThrow('You do not have access');
    await expect(check(undefined, me)).rejects.toThrow('You do not have access');
    await expect(check({ ...admin, role: 'user' }, me)).rejects.toThrow('You do not have access');
    await expect(check({ ...admin, disabledAt: new Date() }, me)).rejects.toThrow('You do not have access');
    // Viewing as a customer is never an admin session.
    await expect(check(admin, { ...me, imp: 'a1' })).rejects.toThrow('You do not have access');
  });

  it('still keeps admins to their own scopes', async () => {
    const route = () => undefined;
    AdminScopes('marketing')(route);
    await expect(check({ ...admin, scopes: ['support'] }, me, route)).rejects.toThrow('does not include this');
    await expect(check({ ...admin, scopes: ['marketing'] }, me, route)).resolves.toBe(true);
  });
});
