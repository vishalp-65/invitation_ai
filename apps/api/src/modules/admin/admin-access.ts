import { eq, users, type Database } from '@cardai/db';
import type { AdminScope } from '@cardai/shared';
import {
  ForbiddenException,
  Global,
  Inject,
  Injectable,
  Module,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthedRequest } from '../../common/auth.decorators.js';
import { DB } from '../../infra/infra.module.js';
import { effectiveScopes, hasScope } from './scopes.js';

export { effectiveScopes, hasScope };

export const ADMIN_SCOPE_KEY = 'admin:scopes';

/** Which admin scopes may call this route (owner always can). No decorator = any admin (read-only dashboards). */
export const AdminScopes = (...scopes: AdminScope[]) => SetMetadata(ADMIN_SCOPE_KEY, scopes);

/**
 * Every admin call re-checks the database (a removed or disabled admin loses access at once),
 * then the route's scope. The normal sign-in is the only login step.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthedRequest & { adminScopes?: AdminScope[] }>();
    const user = req.user;
    if (!user || user.imp) throw new ForbiddenException('You do not have access to this');
    const [row] = await this.db.select({ role: users.role, disabledAt: users.disabledAt, scopes: users.adminScopes }).from(users).where(eq(users.id, user.id));
    if (row?.role !== 'admin' || row.disabledAt) throw new ForbiddenException('You do not have access to this');

    const scopes = effectiveScopes(row.scopes);
    req.adminScopes = scopes;
    const needed = this.reflector.getAllAndOverride<AdminScope[] | undefined>(ADMIN_SCOPE_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (needed?.length && !hasScope(scopes, needed)) {
      throw new ForbiddenException({ message: 'Your admin role does not include this. Ask an owner.', details: { scopes: needed } });
    }
    return true;
  }
}

@Global()
@Module({ providers: [AdminGuard], exports: [AdminGuard] })
export class AdminAccessModule {}
