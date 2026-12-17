import { EMPTY_DESIGN_VISIBILITY, PRODUCTS, priceProducts, type PaymentDto } from '@cardai/shared';
import { expect, test, type Page } from '@playwright/test';

/**
 * The real checkout and payment pages in a real browser. Only the API and Razorpay's window are
 * stand-ins, so this needs no API, database, account or keys, and no money can move.
 */
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const ORDER_ID = '22222222-2222-4222-8222-222222222222';
const COMBO = PRODUCTS.combo;
const CHECKOUT = `/dashboard/checkout?event=${EVENT_ID}&plan=combo`;

type Reply = { status?: number; body: unknown };
type Handler = (body: Record<string, unknown>) => Reply;

const payment = (over: Partial<PaymentDto> = {}): PaymentDto => ({
  id: ORDER_ID, eventId: EVENT_ID, eventTitle: 'Asha & Dev', eventExists: true, productCode: 'combo', productName: COMBO.name, features: [...COMBO.features], credits: { ai_clip: 1 },
  state: 'open', listPricePaise: COMBO.pricePaise, discountPaise: 0, couponCode: null, amountPaise: COMBO.pricePaise, refundedPaise: 0, refundedAt: null, refundStatus: null,
  method: null, paymentId: null, failureReason: null, createdAt: new Date().toISOString(), paidAt: null, ...over,
});
const paid = (over: Partial<PaymentDto> = {}) => payment({ state: 'paid', method: 'upi', paymentId: 'pay_test', paidAt: new Date().toISOString(), ...over });

/** Signs in (cookies only), answers the API, and replaces Razorpay's window with one that does `razorpay`. */
async function open(page: Page, { features = [], razorpay = 'pay', api = {} }: { features?: string[]; razorpay?: 'pay' | 'close'; api?: Record<string, Handler> }, path = CHECKOUT) {
  const calls: Array<{ key: string; body: Record<string, unknown> }> = [];
  const replies: Record<string, Handler> = {
    'GET /auth/me': () => ({ body: { id: 'u1', name: 'Asha Verma', email: 'asha@example.test', role: 'user' } }),
    'GET /offers/active': () => ({ body: { products: priceProducts({}, null), sale: null, announcements: [], designs: EMPTY_DESIGN_VISIBILITY } }),
    [`GET /events/${EVENT_ID}`]: () => ({ body: { id: EVENT_ID, title: 'Asha & Dev', features, credits: {}, access: 'owner' } }),
    'POST /payments/orders': (b) => ({
      body: { orderId: ORDER_ID, provider: 'razorpay', providerOrderId: 'order_test', keyId: 'rzp_test_e2e', amountPaise: b.expectedPaise, currency: 'INR', productName: COMBO.name, prefill: {} },
    }),
    'POST /payments/verify': () => ({ body: { ok: true } }),
    [`POST /payments/orders/${ORDER_ID}/check`]: () => ({ body: paid() }),
    'POST /track': () => ({ body: {} }),
    ...api,
  };
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const key = `${req.method()} ${new URL(req.url()).pathname.replace('/api', '')}`;
    const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
    calls.push({ key, body });
    const r = replies[key]?.(body) ?? { status: 404, body: { statusCode: 404, message: `No stand-in for ${key}` } };
    await route.fulfill({ status: r.status ?? 200, json: r.body });
  });
  await page.route('https://checkout.razorpay.com/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.Razorpay = class {
        constructor(o) { this.o = o; }
        on() {}
        open() {
          setTimeout(() => ${razorpay === 'pay' ? "this.o.handler({ razorpay_payment_id: 'pay_test', razorpay_signature: 'sig' })" : 'this.o.modal.ondismiss()'}, 50);
        }
      };`,
    }),
  );
  // Tracking normally uses a beacon, whose body can't be read here; without it the app uses fetch.
  await page.addInitScript(() => Object.defineProperty(navigator, 'sendBeacon', { value: undefined }));
  const url = test.info().project.use.baseURL!;
  await page.context().addCookies([{ name: 'cai_s', value: '1', url }, { name: 'cai_in', value: '1', url }]);
  await page.goto(path);
  return {
    sent: (key: string) => calls.filter((c) => c.key === key).map((c) => c.body),
    tracked: () => calls.filter((c) => c.key === 'POST /track').flatMap((c) => (c.body.events as Array<{ name: string; props?: { product?: string } }>).map((e) => `${e.name} ${e.props?.product ?? ''}`.trim())),
  };
}

const payButton = (page: Page) => page.getByRole('button', { name: /^Pay ₹/ });

test('a coupon from a link lowers the total, and paying ends on the receipt', async ({ page }) => {
  const total = 95_920;
  const app = await open(
    page,
    {
      api: {
        'POST /offers/coupon/quotes': () => ({ body: { code: 'SHAADI20', description: '20% off', quotes: { combo: { code: 'SHAADI20', description: '20% off', discountPaise: COMBO.pricePaise - total, totalPaise: total } } } }),
        [`POST /payments/orders/${ORDER_ID}/check`]: () => ({ body: paid({ couponCode: 'SHAADI20', discountPaise: COMBO.pricePaise - total, amountPaise: total }) }),
      },
    },
    `${CHECKOUT}&coupon=SHAADI20`,
  );
  await expect(payButton(page)).toHaveText('Pay ₹959.20');
  await payButton(page).click();

  await expect(page).toHaveURL(new RegExp(`/dashboard/payments/${ORDER_ID}`));
  await expect(page.getByRole('heading', { name: 'Payment received' })).toBeVisible();
  await expect(page.getByText('Discount (SHAADI20)')).toBeVisible();
  // The server gets the price that was on screen, so it can refuse a different one.
  expect(app.sent('POST /payments/orders')).toEqual([{ eventId: EVENT_ID, productCode: 'combo', couponCode: 'SHAADI20', expectedPaise: total }]);
  expect(app.sent('POST /payments/verify')).toHaveLength(1);
  await expect.poll(app.tracked).toEqual(expect.arrayContaining(['checkout_view combo', 'checkout_start combo']));
});

test('a declined payment says why, in view, and can be tried again', async ({ page }) => {
  await open(page, { razorpay: 'close', api: { [`POST /payments/orders/${ORDER_ID}/check`]: () => ({ body: payment({ state: 'failed', failureReason: 'Your bank declined the payment.' }) }) } });
  await payButton(page).click();
  await expect(page.getByText(/Your bank declined the payment\./)).toBeInViewport();
  await expect(payButton(page)).toBeEnabled();
  await expect(page).toHaveURL(/\/dashboard\/checkout/);
});

test('a payment we could not confirm yet waits, and never reads as failed', async ({ page }) => {
  let checks = 0;
  await open(page, {
    api: {
      'POST /payments/verify': () => ({ status: 503, body: { statusCode: 503, message: 'Busy' } }),
      [`POST /payments/orders/${ORDER_ID}/check`]: () => ({ body: ++checks < 2 ? payment() : paid() }),
    },
  });
  await payButton(page).click();
  await expect(page.getByRole('heading', { name: 'Confirming your payment' })).toBeVisible();
  await expect(page.getByText(/do not pay again/i)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Payment received' })).toBeVisible();
});

test('a price that changed is shown before anyone pays it', async ({ page }) => {
  let raised = false;
  const now = COMBO.pricePaise + 10_000;
  const app = await open(page, {
    api: {
      'GET /offers/active': () => ({
        body: { products: priceProducts(raised ? { combo: { pricePaise: now, mrpPaise: null } } : {}, null), sale: null, announcements: [], designs: EMPTY_DESIGN_VISIBILITY },
      }),
      'POST /payments/orders': () => {
        raised = true;
        return { status: 409, body: { statusCode: 409, message: 'The price has changed.', details: { reason: 'price_changed' } } };
      },
    },
  });
  await payButton(page).click();
  await expect(page.getByText('The price has changed.')).toBeVisible();
  await expect(payButton(page)).toHaveText('Pay ₹1,299');
  expect(app.sent('POST /payments/verify')).toHaveLength(0);
});

test('a plan the invitation already has cannot be bought again', async ({ page }) => {
  const app = await open(page, { features: [...COMBO.features] });
  await expect(page.getByText('Already on this invitation')).toBeVisible();
  await expect(payButton(page)).toBeDisabled();
  expect(app.tracked()).not.toContain('checkout_view combo');
});

for (const [name, size] of [
  ['small phone', { width: 360, height: 740 }],
  ['desktop', { width: 1280, height: 800 }],
] as const) {
  test(`the Pay button is on screen and nothing is cut off (${name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page, {});
    await expect(payButton(page)).toHaveCount(1);
    await expect(payButton(page)).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}
