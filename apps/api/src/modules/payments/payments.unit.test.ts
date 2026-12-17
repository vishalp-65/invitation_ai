import { planOwned, PRODUCTS } from '@cardai/shared';
import { describe, expect, it, vi } from 'vitest';
import type { GatewayRefund, PaymentGateway } from './payment-gateway.js';

// The real infra module opens DB/Redis pools and parses env at import; only its DI tokens are needed here.
vi.mock('../../infra/infra.module.js', () => ({
  DB: Symbol('DB'),
  DB_READ: Symbol('DB_READ'),
  REDIS: Symbol('REDIS'),
  STORAGE: Symbol('STORAGE'),
  OPENROUTER: Symbol('OPENROUTER'),
}));

const { PaymentsService, withRetry } = await import('./payments.service.js');
const { claimedAt, PaymentWatchService } = await import('./payment-watch.service.js');
const { revocationPlan } = await import('./plans.js');
const { paymentState } = await import('./payment-dto.js');

type Claim = { id: string; refundId: string; providerPaymentId: string | null; refundedPaise: number; amountPaise: number; couponCode: string | null };

/** Just enough of Drizzle's chain for reconcileRefunds: a select of claims (or the event's title), then guarded updates. */
function fakeDb(claims: Claim[], updateHits = true) {
  const updates: Array<Record<string, unknown>> = [];
  const db = {
    select: () => ({ from: () => ({ where: () => Object.assign(Promise.resolve([{ title: 'Test' }]), { limit: async () => claims }) }) }),
    delete: () => ({ where: async () => undefined }),
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: () => ({
          returning: async () => {
            updates.push(values);
            return updateHits ? [{ id: 'x' }] : [];
          },
        }),
      }),
    }),
  };
  return { db, updates };
}

function service(db: unknown, refunds: GatewayRefund[] | Error) {
  const gateway = {
    refundsOf: vi.fn(async () => {
      if (refunds instanceof Error) throw refunds;
      return refunds;
    }),
  } as unknown as PaymentGateway;
  const none = {} as never;
  const mail = { toUser: vi.fn(async () => undefined) };
  const offers = { releaseUse: vi.fn(async () => undefined) };
  const payments = new PaymentsService(db as never, gateway, none, none, none, offers as never, none, mail as never);
  return Object.assign(new PaymentWatchService(db as never, gateway, payments, mail as never), { sent: mail.toUser, released: offers.releaseUse });
}

const stale = `pending:${Date.now() - 60 * 60_000}`;
const claim = (over: Partial<Claim> = {}): Claim => ({ id: 'o1', refundId: stale, providerPaymentId: 'pay_1', refundedPaise: 0, amountPaise: 10_000, couponCode: null, ...over });
const refund = (id: string, amountPaise: number, status: GatewayRefund['status'] = 'processed'): GatewayRefund => ({ id, amountPaise, status, createdAt: 1 });

describe('reconcileRefunds', () => {
  it('records a refund Razorpay holds but we never saved', async () => {
    const { db, updates } = fakeDb([claim()]);
    const out = await service(db, [refund('rfnd_1', 10_000)]).reconcileRefunds();
    expect(out.settled).toEqual([{ orderId: 'o1', refundedPaise: 10_000, recovered: true }]);
    expect(updates[0]).toMatchObject({ refundId: 'rfnd_1', refundedPaise: 10_000, status: 'refunded' });
  });

  it('keeps a partial refund as paid and ignores failed refunds', async () => {
    const { db, updates } = fakeDb([claim()]);
    await service(db, [refund('rfnd_1', 4_000), refund('rfnd_2', 6_000, 'failed')]).reconcileRefunds();
    expect(updates[0]).toMatchObject({ refundId: 'rfnd_1', refundedPaise: 4_000, status: 'paid' });
  });

  it('only releases the claim when nothing new was refunded', async () => {
    const { db, updates } = fakeDb([claim({ refundedPaise: 4_000 })]);
    const out = await service(db, [refund('rfnd_1', 4_000)]).reconcileRefunds();
    expect(out.settled[0]?.recovered).toBe(false);
    expect(updates[0]).toEqual({ refundId: 'rfnd_1', refundStatus: 'processed', gatewayCheckedAt: expect.any(Date) });
  });

  it('emails the customer about a recovered refund and gives the coupon use back', async () => {
    const { db } = fakeDb([claim({ couponCode: 'TEN', refundedPaise: 4_000 })]);
    const svc = service(db, [refund('rfnd_1', 4_000), refund('rfnd_2', 6_000)]);
    await svc.reconcileRefunds();
    expect(svc.sent).toHaveBeenCalledTimes(1);
    const build = (svc.sent.mock.calls[0] as unknown[])[2] as (u: { name: string }) => unknown;
    expect(build({ name: 'A' })).toMatchObject({ amountPaise: 6_000, full: true, refundId: 'rfnd_2' });
    expect(svc.released).toHaveBeenCalledWith('TEN');
  });

  it('makes the order paid again when the bank sent the refund back', async () => {
    const { db, updates } = fakeDb([claim({ refundedPaise: 10_000 })]);
    const svc = service(db, [refund('rfnd_1', 10_000, 'failed')]);
    await svc.reconcileRefunds();
    expect(updates[0]).toEqual({ refundId: null, refundStatus: 'failed', gatewayCheckedAt: expect.any(Date), refundedPaise: 0, status: 'paid' });
    expect(svc.sent).not.toHaveBeenCalled();
  });

  it('leaves fresh claims alone (a refund may still be in flight)', async () => {
    const { db, updates } = fakeDb([claim({ refundId: `pending:${Date.now()}` })]);
    const out = await service(db, [refund('rfnd_1', 10_000)]).reconcileRefunds();
    expect(out.settled).toEqual([]);
    expect(updates).toEqual([]);
  });

  it('treats a legacy bare "pending" claim as stale', async () => {
    const { db } = fakeDb([claim({ refundId: 'pending' })]);
    const out = await service(db, []).reconcileRefunds();
    expect(out.settled).toHaveLength(1);
  });

  it('reports orders it could not check, without touching them', async () => {
    const { db, updates } = fakeDb([claim()]);
    const out = await service(db, new Error('Razorpay down')).reconcileRefunds();
    expect(out.failed).toEqual(['o1']);
    expect(updates).toEqual([]);
  });

  it('does not report a claim someone else settled meanwhile', async () => {
    const { db } = fakeDb([claim()], false);
    const out = await service(db, [refund('rfnd_1', 10_000)]).reconcileRefunds();
    expect(out.settled).toEqual([]);
  });
});

describe('helpers', () => {
  it('planOwned is true when a plan would add nothing lasting; packs can always be bought again', () => {
    const owned = ['image_hd', 'ai_clip'];
    expect(planOwned({ features: ['image_hd'] }, owned)).toBe(true);
    expect(planOwned({ features: ['image_hd', 'video_hd'] }, owned)).toBe(false);
    expect(planOwned({ features: ['ai_clip'], credits: { ai_clip: 1 } }, owned)).toBe(false);
    expect(planOwned(PRODUCTS.combo, PRODUCTS.combo.features)).toBe(true);
  });

  it('paymentState tells an open checkout from a declined one', () => {
    const o = { status: 'created' as const, failedAt: null, refundedPaise: 0 };
    expect(paymentState(o)).toBe('open');
    expect(paymentState({ ...o, failedAt: new Date() })).toBe('failed');
    expect(paymentState({ ...o, status: 'paid', failedAt: new Date() })).toBe('paid');
    expect(paymentState({ ...o, status: 'paid', refundedPaise: 100 })).toBe('partly_refunded');
  });

  it('claimedAt reads the claim time, 0 for legacy claims', () => {
    expect(claimedAt('pending:1700000000000')).toBe(1_700_000_000_000);
    expect(claimedAt('pending')).toBe(0);
  });

  it('withRetry retries then succeeds, and gives up after the last attempt', async () => {
    let calls = 0;
    await expect(withRetry(async () => (++calls < 3 ? Promise.reject(new Error('flaky')) : 'ok'), 3, 1)).resolves.toBe('ok');
    expect(calls).toBe(3);
    await expect(withRetry(async () => Promise.reject(new Error('down')), 2, 1)).rejects.toThrow('down');
  });
});

describe('revocationPlan', () => {
  const row = (feature: string, credits = 0, orderId: string | null = 'o1') => ({ feature: feature as never, credits, orderId });

  it('removes features only this order granted', () => {
    const steps = revocationPlan({ id: 'o1', productCode: 'website' }, [], [row('website_premium'), row('rsvp'), row('personalized_links'), row('image_hd', 0, 'o0')]);
    expect(steps).toEqual([
      { feature: 'website_premium', action: 'delete' },
      { feature: 'rsvp', action: 'delete' },
      { feature: 'personalized_links', action: 'delete' },
    ]);
  });

  it("takes only this order's credits off a shared row, even when the row names another order", () => {
    // Two background packs: the row still points at the first order.
    const steps = revocationPlan({ id: 'o2', productCode: 'ai_backgrounds' }, [{ id: 'o1', productCode: 'ai_backgrounds' }], [row('ai_background', 20, 'o1')]);
    expect(steps).toEqual([{ feature: 'ai_background', action: 'update', credits: 10, orderId: 'o1' }]);
  });

  it('keeps a feature another paid order grants and re-points the row at it', () => {
    const steps = revocationPlan({ id: 'o1', productCode: 'website' }, [{ id: 'o2', productCode: 'combo' }], [row('website_premium'), row('rsvp'), row('personalized_links')]);
    expect(steps.every((s) => s.action === 'update' && s.orderId === 'o2')).toBe(true);
  });

  it('never drops credits below zero, and keeps admin grants', () => {
    expect(revocationPlan({ id: 'o1', productCode: 'ai_backgrounds' }, [], [row('ai_background', 3, null)])).toEqual([
      { feature: 'ai_background', action: 'update', credits: 0, orderId: null },
    ]);
    expect(revocationPlan({ id: 'o1', productCode: 'card' }, [], [row('image_hd', 0, null)])).toEqual([]);
  });

  it('deletes a spent credit row nothing else backs', () => {
    expect(revocationPlan({ id: 'o1', productCode: 'ai_clip' }, [], [row('ai_clip', 0)])).toEqual([{ feature: 'ai_clip', action: 'delete' }]);
  });
});
