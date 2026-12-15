/**
 * Occasion → the free card family made for it; its matching video / website design shares the id.
 *
 * Written out instead of derived from the families: `site/designs.ts` needs only this table, and
 * every guest page loads that file. Deriving it would send the whole card catalogue to guests.
 * A test keeps it in step with `OCCASION_FAMILIES`.
 */
export const OCCASION_HEADLINERS: Record<string, string> = {
  haldi: 'haldi-sunshine',
  mehendi: 'mehendi-hands',
  sangeet: 'sangeet-nights',
  'ring-ceremony': 'ring-promise',
  tilak: 'tilak-kumkum',
  roka: 'roka-shagun',
  cocktail: 'cocktail-hour',
  bachelorette: 'bach-squad',
  'first-birthday': 'one-tiny',
  'milestone-birthday': 'golden-jubilee',
  'kitty-party': 'kitty-high-tea',
  graduation: 'grad-capstone',
  farewell: 'farewell-wings',
  reunion: 'reunion-polaroid',
  'satyanarayan-katha': 'katha-kalash',
  diwali: 'diwali-diya',
  holi: 'holi-rang',
  christmas: 'xmas-joy',
  'new-year': 'ny-countdown',
  'raksha-bandhan': 'rakhi-dhaga',
  'bhai-dooj': 'bhaidooj-tika',
  eid: 'eid-chand',
  navratri: 'garba-raas',
  'ganesh-chaturthi': 'ganpati-bappa',
  lohri: 'lohri-bonfire',
  sankranti: 'patang-utsav',
  onam: 'onam-pookalam',
  'durga-puja': 'durga-dhak',
  'karva-chauth': 'karva-chand',
  janmashtami: 'krishna-flute',
  gurpurab: 'gurpurab-prakash',
  'group-trip': 'trip-wanderlust',
  'family-trip': 'family-voyage',
  'holiday-greeting': 'holiday-postcard',
};
