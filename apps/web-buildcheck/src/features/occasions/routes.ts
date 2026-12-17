import type { EventTypeId } from '@cardai/shared';

/**
 * Occasions that have their own landing page (`/<slug>`), in menu order. This map stays tiny and has
 * no copy in it, so client components (footer, homepage) can import it without pulling the page text.
 */
export const OCCASION_SLUGS = {
  wedding: 'wedding-invitation',
  engagement: 'engagement-invitation',
  'griha-pravesh': 'griha-pravesh-invitation',
  birthday: 'birthday-invitation',
  nikah: 'nikah-invitation',
  puja: 'puja-invitation',
  'naming-ceremony': 'naming-ceremony-invitation',
  mundan: 'mundan-invitation',
  'baby-shower': 'baby-shower-invitation',
  anniversary: 'anniversary-invitation',
  reception: 'reception-invitation',
  'anand-karaj': 'anand-karaj-invitation',
  'christian-wedding': 'church-wedding-invitation',
  annaprashan: 'annaprashan-invitation',
  upanayana: 'thread-ceremony-invitation',
  jagran: 'jagran-invitation',
  bhandara: 'bhandara-invitation',
  retirement: 'retirement-invitation',
  'shop-opening': 'shop-opening-invitation',
  corporate: 'corporate-event-invitation',
  haldi: 'haldi-invitation',
  mehendi: 'mehndi-invitation',
  sangeet: 'sangeet-invitation',
  'ring-ceremony': 'ring-ceremony-invitation',
  roka: 'roka-ceremony-invitation',
  tilak: 'tilak-ceremony-invitation',
  cocktail: 'cocktail-party-invitation',
  bachelorette: 'bachelorette-party-invitation',
  'first-birthday': 'first-birthday-invitation',
  'milestone-birthday': 'milestone-birthday-invitation',
  'kitty-party': 'kitty-party-invitation',
  graduation: 'graduation-party-invitation',
  farewell: 'farewell-party-invitation',
  reunion: 'reunion-invitation',
  'satyanarayan-katha': 'satyanarayan-katha-invitation',
  diwali: 'diwali-greeting-card',
  holi: 'holi-greeting-card',
  christmas: 'christmas-card',
  'new-year': 'new-year-greeting-card',
  'raksha-bandhan': 'raksha-bandhan-greeting-card',
  'bhai-dooj': 'bhai-dooj-greeting-card',
  eid: 'eid-mubarak-card',
  navratri: 'navratri-greeting-card',
  'ganesh-chaturthi': 'ganesh-chaturthi-invitation',
  lohri: 'lohri-greeting-card',
  sankranti: 'makar-sankranti-greeting-card',
  onam: 'onam-greeting-card',
  'durga-puja': 'durga-puja-greeting-card',
  'karva-chauth': 'karva-chauth-greeting-card',
  janmashtami: 'janmashtami-greeting-card',
  gurpurab: 'gurpurab-greeting-card',
  'group-trip': 'group-trip-invitation',
  'family-trip': 'family-trip-invitation',
  'holiday-greeting': 'holiday-greeting-card',
} as const satisfies Partial<Record<EventTypeId, string>>;

export type OccasionWithPage = keyof typeof OCCASION_SLUGS;

/** Landing page for an occasion when it has one, otherwise straight into the maker. */
export function occasionHref(type: string): string {
  const slug = (OCCASION_SLUGS as Record<string, string>)[type];
  return slug ? `/${slug}` : `/create?type=${type}`;
}
