/** Single place to rename the product. Everything user-facing reads from here. */
export const BRAND = {
  name: 'Noyta',
  /** Primary domain (न्योता, "an invitation"). */
  domain: 'noyta.in',
  url: 'https://noyta.in',
  tagline: 'Card, video & website invitations in 2 minutes',
  supportEmail: 'support@noyta.in',
  supportWhatsApp: '+910000000000',
  /** On free images and videos: the address tells everyone a card is forwarded to where to make one. */
  watermarkText: 'Made with Noyta · noyta.in',
  /**
   * Official Noyta profiles on other sites, sent as Organization `sameAs` so search engines and AI
   * assistants can tie them to noyta.in. Add only real, live profile URLs that we control.
   */
  profiles: [] as readonly string[],
} as const;
