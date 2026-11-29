import type { BlogPost } from '../types';

export const post: BlogPost = {
  slug: 'e-invitation-for-wedding',
  title: 'E-Invitation Card for Wedding: Digital Invite Guide',
  h1: 'E-invitation card for a wedding: the complete guide to digital invites',
  description:
    'Wedding e-invitation guide: card, video or website, the right size for WhatsApp, what to write, when to send, etiquette for elders and free options.',
  excerpt:
    'A wedding e-invite can be an image card, a short video or a website with RSVP. Here is what each is good for, the sizes that look right on WhatsApp, the etiquette families still expect, and how to make one free.',
  published: '2026-11-29',
  updated: '2026-11-29',
  category: 'Guides',
  occasions: ['wedding', 'engagement', 'reception'],
  keywords: ['e invitation card for wedding', 'digital wedding invitation', 'e invite for wedding', 'e invitation card for wedding free', 'digital invitation card for wedding', 'wedding e invite', 'e invitation video for wedding'],
  readMinutes: 7,
  body: [
    {
      t: 'p',
      text: 'An e-invitation (e-invite) is a wedding invitation you send digitally instead of, or as well as, a printed card. In India it almost always travels on WhatsApp. Done well, it reaches every guest in minutes, costs little or nothing, and lets people reply without a phone call.',
    },
    { t: 'h2', id: 'types', text: 'The three kinds of wedding e-invitation' },
    {
      t: 'table',
      head: ['Type', 'What it is', 'Best for'],
      rows: [
        ['Image card', 'A single HD image, like a printed card', 'Elders, quick forwarding, printing later'],
        ['Video invitation', 'A 30–60 second 9:16 video with music', 'Excitement, WhatsApp Status, younger guests'],
        ['Wedding website', 'A link with schedule, maps, photos and RSVP', 'Multi-day weddings, outstation guests, headcounts'],
      ],
    },
    {
      t: 'p',
      text: 'Most families now send two or three: the video first, the image card for elders, and the website link for replies. Making them in one matching design keeps it looking planned rather than patched together.',
    },
    { t: 'h2', id: 'sizes', text: 'The right size and format for WhatsApp' },
    {
      t: 'ul',
      items: [
        'Image card: portrait, at least 1080 pixels wide, saved as JPG or PNG so text stays sharp.',
        'Video: vertical 9:16 MP4 under 16 MB — above that, WhatsApp compresses it and text blurs.',
        'Website: a short link that opens in the phone’s browser, with no app or login for guests.',
        'Printed copies: a 5×7 inch PDF of the same design for the press.',
      ],
    },
    { t: 'h2', id: 'what-to-write', text: 'What to write on a wedding e-invite' },
    {
      t: 'p',
      text: 'The content is the same as a printed card — blessing, hosts, couple, functions, venue — but keep the image text short and move the detail to the website. Long paragraphs are hard to read on a phone screen.',
    },
    {
      t: 'sample',
      title: 'Message to send with the e-invite',
      text: 'Namaste [Name] ji 🙏\nWith the blessings of our elders, [Bride] and [Groom] are getting married on [Date] in [City]. Our invitation is attached — please tell us which functions you can attend: [RSVP link]\n[Your name] and family',
    },
    { t: 'h2', id: 'etiquette', text: 'E-invite etiquette Indian families still expect' },
    {
      t: 'ul',
      items: [
        'Call elders and close relatives yourself, before or right after sending. A WhatsApp message alone can feel casual to them.',
        'Send personally, not only in a big group: “Sharma ji and family” reads very differently from a forward.',
        'Keep a few printed cards for grandparents and for families who expect one at the door.',
        'Send a reminder a week before, and the venue location on the day.',
      ],
    },
    { t: 'h2', id: 'when', text: 'When to send a wedding e-invitation' },
    {
      t: 'p',
      text: 'Send save the dates three to six months ahead for destination or long-distance weddings, the e-invite four to six weeks before, and a reminder in the final week. Our timeline guide covers each step.',
    },
    { t: 'h2', id: 'free', text: 'Can you make a wedding e-invitation free?' },
    {
      t: 'p',
      text: 'Yes. On Noyta you can preview every design with your own names for free, and a free account makes image cards, a video invitation and an invitation website with a small “Made with Noyta” mark. Paying once for the wedding removes the mark and unlocks premium designs — there is no subscription.',
    },
    {
      t: 'cta',
      text: 'Make the card, video and RSVP website in one design, in Hindi or 11 more languages.',
      href: '/create?type=wedding',
      label: 'Make your e-invite',
    },
    { t: 'h2', id: 'mistakes', text: 'Common e-invite mistakes' },
    {
      t: 'ul',
      items: [
        'Tiny text on a busy background — test it on a cheap phone in sunlight.',
        'A video over 16 MB that arrives blurred.',
        'Different dates on the card, video and website after a change: edit once and remake all three.',
        'No way to reply, so you end up counting guests over a hundred phone calls.',
      ],
    },
  ],
  faq: [
    ['Is it okay to send a wedding invitation on WhatsApp?', 'Yes, it is now the norm in India. Call elders and close family as well, and keep a few printed cards for those who expect one.'],
    ['What is the best format for a wedding e-invite?', 'An HD portrait image card for everyone, a 9:16 video under 16 MB for WhatsApp, and a website link if you need RSVPs.'],
    ['How do I make an e-invitation card for a wedding free?', 'Pick a design on Noyta, type the names, dates and venues, and download the card or share the website link. Free invites carry a small Noyta mark.'],
  ],
};
