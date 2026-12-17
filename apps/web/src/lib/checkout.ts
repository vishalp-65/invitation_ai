'use client';

import { BRAND, type CheckoutConflict, type CheckoutDto, type PaymentDto } from '@cardai/shared';
import { api, ApiError } from './api';
import { track } from './track';

interface RazorpayFailure {
  error?: { description?: string };
}
declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (res: RazorpayFailure) => void) => void };
  }
}

/**
 * - `paid`: unlocked on the server.
 * - `pending`: the customer paid, but we could not confirm it yet; the payment page keeps checking.
 * - `dismissed`: closed without paying. `reason` is the bank's, when a try was declined.
 */
export type BuyResult = { status: 'paid' | 'pending'; orderId: string } | { status: 'dismissed'; orderId: string; reason: string | null };

export interface BuyOptions {
  couponCode?: string;
  /** The total on screen: the server refuses when the price went up since. */
  expectedPaise?: number;
}

let loading: Promise<void> | null = null;
/** Razorpay's script, once. Call it early so the payment window opens without a wait. */
export function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => {
      // Forget the failure, so the next tap tries again.
      loading = null;
      s.remove();
      reject(new Error('Could not load the payment window. Check your connection.'));
    };
    document.body.appendChild(s);
  });
  return loading;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Asks the server to look the payment up at the gateway. */
export const checkPayment = (orderId: string) => api<PaymentDto>(`/payments/orders/${orderId}/check`, { method: 'POST' });

/** The machine-readable reason a checkout was refused, if the server gave one. */
export const checkoutConflict = (err: unknown) => (err instanceof ApiError && err.status === 409 ? (err.details as CheckoutConflict | undefined) : undefined);

/**
 * Opens Razorpay Checkout (UPI, cards, net banking, wallets) and confirms the payment on the server.
 * In local development without keys the API returns keyId "mock" and we skip the popup.
 */
export async function buy(eventId: string, productCode: string, { couponCode, expectedPaise }: BuyOptions = {}): Promise<BuyResult> {
  const props = { product: productCode, coupon: couponCode ?? null };
  const note = (stage: string, err: unknown) =>
    track('checkout_error', { props: { product: productCode, reason: `${stage}: ${(err as Error)?.message ?? 'error'}`.slice(0, 120) } });
  track('checkout_start', { props });

  let order: CheckoutDto;
  try {
    order = await api<CheckoutDto>('/payments/orders', { method: 'POST', json: { eventId, productCode, couponCode, expectedPaise } });
  } catch (err) {
    const c = checkoutConflict(err);
    if (c?.reason === 'already_paid') return { status: 'paid', orderId: c.orderId };
    note('start', err);
    throw err;
  }
  const { orderId } = order;

  /** Money has moved by now, so a lost connection here must never read as a failed payment. */
  const confirm = async (paymentId: string, signature: string): Promise<BuyResult> => {
    const json = { orderId, razorpayOrderId: order.providerOrderId, razorpayPaymentId: paymentId, razorpaySignature: signature };
    for (const pause of [0, 1000, 3000]) {
      await wait(pause);
      try {
        await api('/payments/verify', { method: 'POST', json });
        return { status: 'paid', orderId };
      } catch (err) {
        note('verify', err);
      }
    }
    return { status: 'pending', orderId };
  };

  if (order.keyId === 'mock') return confirm('pay_mock', 'mock');

  await loadRazorpay().catch((err: unknown) => {
    note('load', err);
    throw err;
  });
  return new Promise<BuyResult>((resolve) => {
    let declined: string | null = null;
    const rzp = new window.Razorpay!({
      key: order.keyId,
      order_id: order.providerOrderId,
      amount: order.amountPaise,
      currency: order.currency,
      name: BRAND.name,
      description: order.productName,
      prefill: order.prefill,
      theme: { color: '#0a0a0a' },
      // The order (and any coupon on it) is held for a limited time.
      timeout: 15 * 60,
      handler: (res: { razorpay_payment_id: string; razorpay_signature: string }) => void confirm(res.razorpay_payment_id, res.razorpay_signature).then(resolve),
      modal: {
        // Asks first: closing the window while a UPI request is waiting on the phone is easy to do by accident.
        confirm_close: true,
        ondismiss: () => {
          // They may have approved it in their UPI app just before closing the window.
          void checkPayment(orderId)
            .catch(() => null)
            .then((p) => {
              if (p?.paidAt) return resolve({ status: 'paid', orderId });
              track('checkout_dismissed', { props });
              resolve({ status: 'dismissed', orderId, reason: p?.failureReason ?? declined });
            });
        },
      },
    });
    // The window itself offers another try; we only keep the reason.
    rzp.on('payment.failed', (res) => {
      declined = res.error?.description ?? null;
      note('declined', new Error(declined ?? 'declined'));
    });
    rzp.open();
  });
}
