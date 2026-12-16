/**
 * Features unlocked per event by purchasing a product.
 * Free tier: FREE_PLAN (5 watermarked images, 1 video, a website in full for 50 people), no RSVP.
 */
export const FEATURES = [
  'image_hd', // watermark-free, full-resolution image card + PDF
  'video_hd', // watermark-free 1080p video invite
  'website_premium', // Site Premium: all themes, animations, characters, unlimited visitors, footer credit only, custom link, gallery, music
  'website_royale', // Site Royale: travel & stay, live updates, guest album, languages, private access, guest-only sections
  'site_extra_year', // keeps the website online one more year per credit
  'rsvp', // RSVP per function + guest management
  'personalized_links', // per-guest links with name + view tracking
  'print_pdf', // print-ready PDF with bleed and crop marks
  'ai_clip', // AI-generated cinematic intro clip (credits)
  'ai_background', // extra AI backgrounds beyond the included allowance (credits)
] as const;
export type Feature = (typeof FEATURES)[number];

export const PRODUCT_CODES = [
  'card',
  'video',
  'website',
  'website_royale',
  'royale_upgrade',
  'combo',
  'ai_clip',
  'print',
  'ai_backgrounds',
  'site_year',
] as const;
export type ProductCode = (typeof PRODUCT_CODES)[number];

export interface Product {
  code: ProductCode;
  name: string;
  description: string;
  pricePaise: number;
  /** Strike-through price for marketing. */
  mrpPaise?: number;
  features: Feature[];
  /** Credits granted for consumable features (e.g. AI clips). */
  credits?: Partial<Record<Feature, number>>;
  highlight?: boolean;
}

/** What a plan unlocks; stored on every order so a later admin edit never changes a past purchase. */
export interface PlanDef {
  name: string;
  features: Feature[];
  credits?: Partial<Record<Feature, number>>;
}

/**
 * Admin-made plans live in the database with codes like `x-wedding-pack-k3f9`; built-in plans are
 * the PRODUCT_CODES above. Every place that accepts a plan code accepts both.
 */
export const CUSTOM_PLAN_PREFIX = 'x-';
export const CUSTOM_PLAN_CODE_RE = /^x-[a-z0-9-]{2,40}$/;
export const isCustomPlanCode = (code: string) => CUSTOM_PLAN_CODE_RE.test(code);
export const isBuiltinPlanCode = (code: string): code is ProductCode => (PRODUCT_CODES as readonly string[]).includes(code);

/** Where a plan is shown: the main plan cards, or the add-on list. */
export const PLAN_PLACEMENTS = ['plan', 'addon'] as const;
export type PlanPlacement = (typeof PLAN_PLACEMENTS)[number];

/** Features that are spent one at a time; a plan granting them should carry a credit count. */
export const CREDIT_FEATURES = ['ai_clip', 'ai_background', 'site_extra_year'] as const satisfies readonly Feature[];

/** Plain-language names of what each feature unlocks (admin plan builder, receipts). */
export const FEATURE_LABELS: Record<Feature, string> = {
  image_hd: 'HD image card + PDF, no watermark',
  video_hd: 'HD video invite, no watermark',
  website_premium: 'Site Premium (all themes, unlimited visitors)',
  website_royale: 'Site Royale (travel, live updates, no branding)',
  site_extra_year: 'Website online one more year',
  rsvp: 'RSVP + guest management',
  personalized_links: 'Personal guest links',
  print_pdf: 'Print-ready PDF',
  ai_clip: 'AI cinematic intro clip',
  ai_background: 'Extra AI backgrounds',
};

export const PRODUCTS: Record<ProductCode, Product> = {
  card: {
    code: 'card',
    name: 'Image Card',
    description: 'HD multi-page card, no watermark, PDF download',
    pricePaise: 7900,
    features: ['image_hd'],
  },
  video: {
    code: 'video',
    name: 'Video Invite',
    description: 'HD video invite with music, no watermark, WhatsApp ready',
    pricePaise: 24900,
    features: ['video_hd'],
  },
  website: {
    code: 'website',
    name: 'Site Premium',
    description: 'Animated invitation website with RSVP, personal guest links, gallery, music and your own short link; unlimited visitors, online 1 year',
    pricePaise: 59900,
    features: ['website_premium', 'rsvp', 'personalized_links'],
  },
  website_royale: {
    code: 'website_royale',
    name: 'Site Royale',
    description: 'Everything in Premium + travel & stay per guest, live updates, guest photo album, second language, private access, sections for chosen guests, no Noyta branding, online 2 years',
    pricePaise: 149900,
    features: ['website_premium', 'website_royale', 'rsvp', 'personalized_links'],
  },
  royale_upgrade: {
    code: 'royale_upgrade',
    name: 'Upgrade to Royale',
    description: 'Already on Site Premium? Add every Royale feature for the difference.',
    pricePaise: 90000,
    features: ['website_royale'],
  },
  combo: {
    code: 'combo',
    name: 'Complete',
    description: 'HD card + HD video + Site Premium website with RSVP and guest links + print-ready PDF + 1 AI intro clip',
    pricePaise: 119900,
    features: ['image_hd', 'video_hd', 'website_premium', 'rsvp', 'personalized_links', 'print_pdf', 'ai_clip'],
    credits: { ai_clip: 1 },
    highlight: true,
  },
  ai_clip: {
    code: 'ai_clip',
    name: 'AI Cinematic Intro',
    description: '6-second AI-generated cinematic intro for your video',
    pricePaise: 14900,
    features: ['ai_clip'],
    credits: { ai_clip: 1 },
  },
  ai_backgrounds: {
    code: 'ai_backgrounds',
    name: 'AI Background Pack',
    description: '10 more AI-generated backgrounds for this invitation',
    pricePaise: 4900,
    features: ['ai_background'],
    credits: { ai_background: 10 },
  },
  site_year: {
    code: 'site_year',
    name: 'One more year online',
    description: 'Keep your invitation website (and guest album) online for another year',
    pricePaise: 19900,
    features: ['site_extra_year'],
    credits: { site_extra_year: 1 },
  },
  print: {
    code: 'print',
    name: 'Print-ready PDF',
    description: '5x7 inch, 300 DPI, bleed & crop marks for any printer',
    pricePaise: 9900,
    features: ['print_pdf'],
  },
};

/** Display name for a stored product code; falls back to the code for retired products. */
export function productName(code: string): string {
  return (PRODUCTS as Record<string, Product | undefined>)[code]?.name ?? code;
}

/** What a built-in plan unlocks (undefined for admin-made codes: read those from the DB or the order). */
export function builtinPlanDef(code: string): PlanDef | undefined {
  const p = (PRODUCTS as Record<string, Product | undefined>)[code];
  return p ? { name: p.name, features: p.features, ...(p.credits ? { credits: p.credits } : {}) } : undefined;
}

/** Share of the order value paid to the template designer (marketplace). */
export const DEFAULT_DESIGNER_REVENUE_SHARE_PCT = 30;

/**
 * AI backgrounds included per invitation: a few free, more once any HD/website product is bought.
 * Beyond that, each one spends an `ai_background` credit (AI Background Pack).
 */
export const AI_BACKGROUNDS_PER_EVENT = { free: 3, paid: 30 } as const;
/** Features that count as an "upgraded" invitation (credit-only add-ons don't). */
export const UPGRADE_FEATURES = ['image_hd', 'video_hd', 'website_premium'] as const;

/** Free-tier daily AI quotas per user (cost guardrails). */
export const FREE_AI_QUOTA_PER_DAY = {
  wording: 15,
  scan: 10,
  transliteration: 200,
  image: 3,
} as const;

/**
 * True when an invitation already has everything lasting in a plan, so buying it would waste money.
 * Features that come as credits can always be topped up: a pure credit pack is never owned, and a
 * bundle with a few credits in it (Complete) is owned once the rest of it is.
 */
export function planOwned(plan: { features: readonly string[]; credits?: Partial<Record<string, number>> | null }, owned: readonly string[]): boolean {
  const lasting = plan.features.filter((f) => !plan.credits?.[f]);
  return lasting.length > 0 && lasting.every((f) => owned.includes(f));
}
