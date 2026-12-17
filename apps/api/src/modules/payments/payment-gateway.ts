import type { Env } from '../../config/env.js';
import { hmacSha256Hex, safeEqual } from '../../common/crypto.js';

export interface GatewayOrder {
  id: string;
  amountPaise: number;
}

export interface PaymentGateway {
  readonly name: 'razorpay' | 'mock' | 'disabled';
  readonly publicKey: string;
  createOrder(amountPaise: number, receipt: string, notes: Record<string, string>): Promise<GatewayOrder>;
  verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean;
  verifyWebhookSignature(rawBody: Buffer, signature: string): boolean;
  /**
   * Refunds a captured payment (paise). Throws `GatewayRefusedError` only when the gateway said no;
   * any other error means the refund may or may not have gone through.
   */
  refund(paymentId: string, amountPaise: number, notes: Record<string, string>): Promise<{ id: string; status?: GatewayRefund['status'] }>;
  /** Method used for a payment: upi, card, netbanking, wallet, emi, paylater. */
  paymentMethod(paymentId: string): Promise<string | null>;
  /** Every refund the gateway holds for a payment, oldest first (for reconciliation). */
  refundsOf(paymentId: string): Promise<GatewayRefund[]>;
  /** Every try at paying an order, oldest first. */
  paymentsOf(orderId: string): Promise<GatewayPayment[]>;
  /** Takes an authorised payment; left alone, the gateway returns the money after a few days. */
  capture(paymentId: string, amountPaise: number): Promise<void>;
}

/** The gateway answered and refused: nothing happened, so it is safe to undo or try again. */
export class GatewayRefusedError extends Error {
  override readonly name = 'GatewayRefusedError';
}

export interface GatewayPayment {
  id: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  method: string | null;
  /** Why it failed, worded by the gateway for customers. */
  error: string | null;
  createdAt: number;
}

export interface GatewayRefund {
  id: string;
  amountPaise: number;
  status: 'pending' | 'processed' | 'failed';
  createdAt: number;
}

/** A chargeback, as Razorpay's `payment.dispute.*` webhooks describe it. */
export interface GatewayDispute {
  id: string;
  payment_id: string;
  status: 'open' | 'under_review' | 'won' | 'lost' | 'closed';
  reason_code?: string | null;
  /** Unix seconds. */
  respond_by?: number | null;
}

interface RazorpayList<T> {
  items?: T[];
}

/** Razorpay Orders API over plain fetch (no SDK needed). */
export class RazorpayGateway implements PaymentGateway {
  readonly name = 'razorpay' as const;

  constructor(
    private readonly keyId: string,
    private readonly keySecret: string,
    private readonly webhookSecret: string | undefined,
  ) {}

  get publicKey() {
    return this.keyId;
  }

  /**
   * One API call. A 4xx is a definite no (`GatewayRefusedError`); a timeout, a lost connection or a
   * 5xx throws a plain Error, because the request may still have been carried out.
   */
  private async call<T>(path: string, opts: { body?: unknown; timeoutMs?: number } = {}): Promise<T> {
    const res = await fetch(`https://api.razorpay.com/v1${path}`, {
      method: opts.body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64')}`,
        ...(opts.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
    });
    const body = (await res.json().catch(() => null)) as (T & { error?: { description?: string } }) | null;
    if (res.ok && body) return body;
    const message = body?.error?.description ?? `Razorpay answered ${res.status}`;
    if (res.status >= 400 && res.status < 500 && res.status !== 408) throw new GatewayRefusedError(message);
    throw new Error(message);
  }

  async createOrder(amountPaise: number, receipt: string, notes: Record<string, string>): Promise<GatewayOrder> {
    const o = await this.call<{ id: string; amount: number }>('/orders', {
      // payment_capture: money is taken at once. Without it a payment can stay "authorised" and be
      // returned days later, after we unlocked the plan.
      body: { amount: amountPaise, currency: 'INR', receipt: receipt.slice(0, 40), notes, payment_capture: 1 },
      timeoutMs: 15_000,
    });
    return { id: o.id, amountPaise: o.amount };
  }

  verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
    return safeEqual(hmacSha256Hex(this.keySecret, `${orderId}|${paymentId}`), signature);
  }

  verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
    if (!this.webhookSecret) return false;
    return safeEqual(hmacSha256Hex(this.webhookSecret, rawBody), signature);
  }

  refund(paymentId: string, amountPaise: number, notes: Record<string, string>) {
    return this.call<{ id: string; status?: GatewayRefund['status'] }>(`/payments/${encodeURIComponent(paymentId)}/refund`, {
      body: { amount: amountPaise, speed: 'normal', notes },
      timeoutMs: 20_000,
    });
  }

  async paymentMethod(paymentId: string): Promise<string | null> {
    return (await this.call<{ method?: string }>(`/payments/${encodeURIComponent(paymentId)}`)).method ?? null;
  }

  async refundsOf(paymentId: string): Promise<GatewayRefund[]> {
    const list = await this.call<RazorpayList<{ id: string; amount: number; status: GatewayRefund['status']; created_at: number }>>(
      `/payments/${encodeURIComponent(paymentId)}/refunds?count=100`,
    );
    if (!list.items) throw new Error('Razorpay refunds lookup failed');
    return list.items.map((r) => ({ id: r.id, amountPaise: r.amount, status: r.status, createdAt: r.created_at })).sort((a, b) => a.createdAt - b.createdAt);
  }

  async paymentsOf(orderId: string): Promise<GatewayPayment[]> {
    const list = await this.call<RazorpayList<{ id: string; status: GatewayPayment['status']; method?: string; error_description?: string | null; created_at: number }>>(
      `/orders/${encodeURIComponent(orderId)}/payments`,
    );
    if (!list.items) throw new Error('Razorpay payments lookup failed');
    return list.items
      .map((p) => ({ id: p.id, status: p.status, method: p.method ?? null, error: p.error_description ?? null, createdAt: p.created_at }))
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  async capture(paymentId: string, amountPaise: number): Promise<void> {
    await this.call(`/payments/${encodeURIComponent(paymentId)}/capture`, { body: { amount: amountPaise, currency: 'INR' } });
  }
}

/** Local development without Razorpay keys: signature = "mock". Never used in production. */
export class MockGateway implements PaymentGateway {
  readonly name = 'mock' as const;
  readonly publicKey = 'mock';

  async createOrder(amountPaise: number, receipt: string): Promise<GatewayOrder> {
    return { id: `mock_${receipt}`, amountPaise };
  }

  verifyCheckoutSignature(_o: string, _p: string, signature: string): boolean {
    return signature === 'mock';
  }

  verifyWebhookSignature(): boolean {
    return false;
  }

  async refund(paymentId: string) {
    return { id: `rfnd_mock_${paymentId.slice(-8)}`, status: 'processed' as const };
  }

  async paymentMethod(): Promise<string | null> {
    return 'upi';
  }

  async refundsOf(): Promise<GatewayRefund[]> {
    return [];
  }

  async paymentsOf(): Promise<GatewayPayment[]> {
    return [];
  }

  async capture(): Promise<void> {}
}

/**
 * Production without Razorpay keys: the app runs, checkout is refused. Never falls back to the mock
 * gateway there, which would hand out paid features for free.
 */
export class DisabledGateway implements PaymentGateway {
  readonly name = 'disabled' as const;
  readonly publicKey = '';

  async createOrder(): Promise<GatewayOrder> {
    throw new Error('Payments are not configured');
  }

  verifyCheckoutSignature(): boolean {
    return false;
  }

  verifyWebhookSignature(): boolean {
    return false;
  }

  async refund(): Promise<{ id: string }> {
    throw new Error('Payments are not configured');
  }

  async paymentMethod(): Promise<string | null> {
    return null;
  }

  async refundsOf(): Promise<GatewayRefund[]> {
    return [];
  }

  async paymentsOf(): Promise<GatewayPayment[]> {
    return [];
  }

  async capture(): Promise<void> {}
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export function createGateway(env: Env): PaymentGateway {
  if (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
    return new RazorpayGateway(env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET, env.RAZORPAY_WEBHOOK_SECRET);
  }
  return env.NODE_ENV === 'production' ? new DisabledGateway() : new MockGateway();
}
