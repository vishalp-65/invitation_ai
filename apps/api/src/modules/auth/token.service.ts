import { and, eq, gt, isNull, sessions, type Database } from '@cardai/db';
import type { UserRole } from '@cardai/shared';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { decodeJwt, jwtVerify, SignJWT } from 'jose';
import { ENV, type Env } from '../../config/env.js';
import { DB, REDIS, type Redis } from '../../infra/infra.module.js';
import type { AuthUser } from '../../common/auth.decorators.js';
import { deriveKey, randomToken, sha256 } from '../../common/crypto.js';

/** Access JWT lifetime. The web app renews it silently from the refresh cookie well before it lapses. */
export const ACCESS_TTL_SEC = 60 * 60;
/**
 * Refresh token lifetime, sliding: every rotation starts a fresh one, so anyone who opens the app
 * at least once in this window stays signed in indefinitely.
 */
export const REFRESH_TTL_SEC = 60 * 24 * 3600;
/**
 * A refresh token is swapped for a new one at most this often. In between, a refresh only mints a
 * new access token and the refresh cookie stays as it is, so nothing is lost if the response never
 * reaches the browser (tab closed mid-request, phone asleep, flaky network).
 */
export const ROTATE_AFTER_SEC = 24 * 3600;
/**
 * A refresh token stays usable this long after it was rotated, so two tabs refreshing at the same
 * moment (cookies are shared, the in-page de-dupe is not) don't look like token theft.
 */
export const REFRESH_GRACE_SEC = 60;
const JWT_ISSUER = 'noyta';
const JWT_AUDIENCE = 'noyta-web';

/** Redis marker for accounts an admin disabled, so live access tokens stop working at once. */
export const disabledKey = (userId: string) => `user:disabled:${userId}`;
/** Unix ms after which a user's earlier tokens are void (sign-out everywhere, password reset, disable). */
export const tokensAfterKey = (userId: string) => `auth:tokens-after:${userId}`;
/** A single access token that was signed out before it expired. */
export const deniedAccessKey = (token: string) => `auth:deny:${sha256(token).slice(0, 32)}`;
/** One signed-in device that was ended: its access tokens (they carry the session id) stop at once. */
export const endedSessionKey = (sessionId: string) => `auth:sid-off:${sessionId}`;
/** What became of a rotated refresh token: whose it was, when, and the hash of its successor. */
const rotatedKey = (hash: string) => `auth:rt-rot:${hash}`;

export interface Rotation {
  u: string;
  /** Unix ms of the rotation. */
  at: number;
  /** sha256 of the refresh token that replaced it. */
  next?: string;
}

const expired = () => new UnauthorizedException('Session expired, please sign in again');

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
}

/** A refresh result. No `refreshToken` = the current refresh cookie is still good; keep it. */
export interface RefreshedTokens {
  accessToken: string;
  refreshToken?: string;
}

/**
 * What a presented refresh token entitles the caller to: `access` = a new access token only (the
 * browser's refresh cookie is fine, or a parallel request is already replacing it); `rotate` = a
 * new refresh token too, linked from the rotation record `rot` stored under `hash`.
 */
export type RefreshGrant =
  | { kind: 'access'; userId: string; sessionId?: string }
  | { kind: 'rotate'; userId: string; hash: string; rot: Rotation };

export interface AccessClaims extends AuthUser {
  /** Issued-at, unix seconds. */
  iat: number;
  /** The refresh session this token came from, when it came from one. */
  sid?: string;
}

/**
 * Stateless JWT access token (1 hour) + long-lived opaque refresh token stored hashed in DB
 * (60 days, sliding). Refresh tokens rotate at most once a day. A rotated token that comes back is
 * first treated as a lost response (its successor never reached the browser) and recovered; only
 * when that successor was already used elsewhere is it treated as theft, which ends every session
 * of the account. Access tokens are checked against a per-user "valid after" time, a per-session
 * "ended" marker and a small deny list in Redis, so sign-outs take effect at once.
 */
@Injectable()
export class TokenService {
  private readonly accessKey: Uint8Array;
  /** Pre-HKDF key: tokens signed with it are still accepted until they expire. */
  private readonly legacyKey: Uint8Array;

  constructor(
    @Inject(ENV) env: Env,
    @Inject(DB) private readonly db: Database,
    @Inject(REDIS) private readonly redis: Redis,
  ) {
    this.accessKey = new Uint8Array(deriveKey(env.JWT_ACCESS_SECRET, 'access-jwt'));
    this.legacyKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
  }

  async issue(user: AuthUser, userAgent?: string): Promise<IssuedTokens> {
    const refreshToken = randomToken(48);
    const [row] = await this.db
      .insert(sessions)
      .values({
        userId: user.id,
        refreshTokenHash: sha256(refreshToken),
        userAgent: userAgent?.slice(0, 300),
        expiresAt: new Date(Date.now() + REFRESH_TTL_SEC * 1000),
      })
      .returning({ id: sessions.id });
    const accessToken = await this.signAccess(user, ACCESS_TTL_SEC, row?.id);
    return { accessToken, refreshToken };
  }

  signAccess(user: AuthUser, ttlSec = ACCESS_TTL_SEC, sessionId?: string): Promise<string> {
    return new SignJWT({ role: user.role, ...(user.imp ? { imp: user.imp } : {}), ...(sessionId ? { sid: sessionId } : {}) })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuer(JWT_ISSUER)
      .setAudience(JWT_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${ttlSec}s`)
      .sign(this.accessKey);
  }

  async verifyAccess(token: string): Promise<AccessClaims> {
    const { payload } = await jwtVerify(token, this.accessKey, { algorithms: ['HS256'], issuer: JWT_ISSUER, audience: JWT_AUDIENCE }).catch(() =>
      // Tokens minted before the key derivation shipped carry no iss/aud; they lapsed long ago.
      jwtVerify(token, this.legacyKey, { algorithms: ['HS256'], maxTokenAge: 15 * 60 }),
    );
    if (!payload.sub || typeof payload.iat !== 'number') throw new UnauthorizedException();
    return {
      id: payload.sub,
      role: (payload.role as UserRole) ?? 'user',
      iat: payload.iat,
      ...(typeof payload.imp === 'string' ? { imp: payload.imp } : {}),
      ...(typeof payload.sid === 'string' ? { sid: payload.sid } : {}),
    };
  }

  /** True when the account is disabled, this token or its device was signed out, or it predates a sign-out everywhere. */
  async isRevoked(token: string, claims: AccessClaims): Promise<boolean> {
    const keys = [disabledKey(claims.id), tokensAfterKey(claims.id), deniedAccessKey(token)];
    if (claims.sid) keys.push(endedSessionKey(claims.sid));
    const [disabled, after, denied, ended] = await this.redis.mget(...keys);
    if (disabled || denied || ended) return true;
    // Second precision on purpose: the token issued right after a reset (same second) stays valid.
    return Boolean(after && claims.iat < Math.floor(Number(after) / 1000));
  }

  /** Signs one access token out until it would have expired anyway. */
  async revokeAccess(token: string): Promise<void> {
    try {
      const exp = decodeJwt(token).exp;
      const ttl = exp ? exp - Math.floor(Date.now() / 1000) : ACCESS_TTL_SEC;
      if (ttl > 0) await this.redis.set(deniedAccessKey(token), '1', 'EX', ttl);
    } catch {
      // Not a JWT: nothing to deny.
    }
  }

  /**
   * Renews a session from its refresh token: always a new access token, plus a new refresh token
   * once the current one is a day old. `load` re-checks the account (disabled, role changes).
   */
  async refresh(refreshToken: string, userAgent: string | undefined, load: (userId: string) => Promise<AuthUser>): Promise<RefreshedTokens> {
    const grant = await this.consumeRefresh(refreshToken);
    const user = await load(grant.userId);
    if (grant.kind === 'access') return { accessToken: await this.signAccess(user, ACCESS_TTL_SEC, grant.sessionId) };
    const issued = await this.issue(user, userAgent);
    // Remember the successor, so a browser that never received it can be recovered later.
    await this.setRotation(grant.hash, { ...grant.rot, next: sha256(issued.refreshToken) });
    return issued;
  }

  /**
   * Checks a refresh token. A live token younger than ROTATE_AFTER_SEC is kept; an older one is
   * revoked so the caller issues its successor. A rotated token presented again is let through
   * when it is a parallel request from the same browser (grace window: access only, the other
   * request's response carries the new cookie) or when its successor was never used (the response
   * carrying it was lost); otherwise it is reuse of a copied token.
   */
  async consumeRefresh(refreshToken: string): Promise<RefreshGrant> {
    const hash = sha256(refreshToken);
    const now = Date.now();
    const [live] = await this.db
      .select({ id: sessions.id, userId: sessions.userId, createdAt: sessions.createdAt })
      .from(sessions)
      .where(and(eq(sessions.refreshTokenHash, hash), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date(now))));

    if (live) {
      if (now - live.createdAt.getTime() < ROTATE_AFTER_SEC * 1000) return { kind: 'access', userId: live.userId, sessionId: live.id };
      // Claim the rotation before revoking, so a parallel request always finds the record below.
      const rot: Rotation = { u: live.userId, at: now };
      if (await this.claimRotation(hash, rot)) {
        await this.db
          .update(sessions)
          .set({ revokedAt: new Date(now) })
          .where(and(eq(sessions.id, live.id), isNull(sessions.revokedAt)));
        return { kind: 'rotate', userId: live.userId, hash, rot };
      }
      // A parallel request is rotating it right now: handled below like any rotated token.
    }

    const rot = await this.getRotation(hash);
    // Never rotated: signed out, device ended, or simply expired. Not a theft signal.
    if (!rot) throw expired();
    // Signed out everywhere since the rotation.
    const after = Number((await this.redis.get(tokensAfterKey(rot.u))) ?? 0);
    if (after >= rot.at) throw expired();
    if (now - rot.at < REFRESH_GRACE_SEC * 1000) return { kind: 'access', userId: rot.u };

    if (live && !rot.next) {
      // An earlier rotation was claimed but never finished (the request died midway): redo it.
      const fresh: Rotation = { u: live.userId, at: now };
      await this.setRotation(hash, fresh);
      await this.db.update(sessions).set({ revokedAt: new Date(now) }).where(and(eq(sessions.id, live.id), isNull(sessions.revokedAt)));
      return { kind: 'rotate', userId: live.userId, hash, rot: fresh };
    }

    if (rot.next) {
      // The usual case: this browser never received the successor. Retire the unused successor
      // and let this browser carry on with a fresh token.
      const [taken] = await this.db
        .update(sessions)
        .set({ revokedAt: new Date(now) })
        .where(and(eq(sessions.refreshTokenHash, rot.next), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date(now))))
        .returning({ userId: sessions.userId });
      if (taken) {
        const fresh: Rotation = { u: rot.u, at: now };
        await this.setRotation(hash, fresh);
        return { kind: 'rotate', userId: rot.u, hash, rot: fresh };
      }
      // Another tab of this browser recovered the same token a moment ago.
      const [succ] = await this.db.select({ revokedAt: sessions.revokedAt }).from(sessions).where(eq(sessions.refreshTokenHash, rot.next));
      if (succ?.revokedAt && now - succ.revokedAt.getTime() < REFRESH_GRACE_SEC * 1000) return { kind: 'access', userId: rot.u };
      // The successor was already used by someone else: the old token was copied. End every session.
      await this.revokeAll(rot.u);
      throw expired();
    }

    // Rotated, but the request died before a successor was recorded: no sign of theft, just ask to sign in.
    throw expired();
  }

  /** Writes the rotation record unless one exists: exactly one request gets to rotate a token. */
  private async claimRotation(hash: string, rot: Rotation): Promise<boolean> {
    return (await this.redis.set(rotatedKey(hash), JSON.stringify(rot), 'EX', REFRESH_TTL_SEC, 'NX')) === 'OK';
  }

  private async getRotation(hash: string): Promise<Rotation | null> {
    const raw = await this.redis.get(rotatedKey(hash));
    if (!raw) return null;
    try {
      const v = JSON.parse(raw) as Rotation;
      return typeof v.u === 'string' && typeof v.at === 'number' ? v : null;
    } catch {
      return null;
    }
  }

  private async setRotation(hash: string, rot: Rotation): Promise<void> {
    // Kept as long as the old token could come back: a browser may return after weeks away.
    await this.redis.set(rotatedKey(hash), JSON.stringify(rot), 'EX', REFRESH_TTL_SEC);
  }

  async revoke(refreshToken: string): Promise<void> {
    const hash = sha256(refreshToken);
    await this.db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.refreshTokenHash, hash));
    await this.redis.del(rotatedKey(hash));
  }

  /** Signs the user out everywhere: every refresh token, and every access token issued so far. */
  async revokeAll(userId: string): Promise<void> {
    await this.redis.set(tokensAfterKey(userId), String(Date.now()), 'EX', ACCESS_TTL_SEC + REFRESH_GRACE_SEC + 60);
    await this.db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  }

  /** The user's signed-in devices (live refresh tokens), newest first. */
  async list(userId: string, currentRefreshToken?: string) {
    const current = currentRefreshToken ? sha256(currentRefreshToken) : null;
    const rows = await this.db
      .select({ id: sessions.id, userAgent: sessions.userAgent, createdAt: sessions.createdAt, expiresAt: sessions.expiresAt, hash: sessions.refreshTokenHash })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())));
    return rows
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(({ hash, ...r }) => ({ ...r, current: hash === current }));
  }

  /** Ends one of the user's sessions, its live access token included. */
  async revokeById(userId: string, sessionId: string): Promise<boolean> {
    const res = await this.db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId), isNull(sessions.revokedAt)))
      .returning({ id: sessions.id });
    if (res.length) await this.redis.set(endedSessionKey(sessionId), '1', 'EX', ACCESS_TTL_SEC + 60);
    return res.length > 0;
  }
}
