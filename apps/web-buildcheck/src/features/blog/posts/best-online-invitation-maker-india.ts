import { FREE_PLAN, PRODUCTS } from '@cardai/shared';
import type { BlogPost } from '../types';

/**
 * Comparison of other companies' products. Facts were read on the vendors' own pages (The Wedding
 * Company: its launch announcement) on 16 Dec 2026. Re-check them before changing `updated`, say
 * only what a page states, and keep the disclosure that we make Noyta.
 */
const rupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN')}`;

export const post: BlogPost = {
  slug: 'best-online-invitation-maker-india',
  title: 'Best Online Invitation Makers for Indian Events',
  h1: 'Best online invitation makers for Indian weddings and events, compared',
  description:
    'Seven online invitation makers compared for Indian weddings, birthdays and pujas: Noyta, Canva, The Wedding Company, Evite, Paperless Post and more, by need.',
  excerpt:
    'There is no single best invitation maker. It depends on whether you need an Indian language, a WhatsApp video, RSVPs for several functions, or complete design freedom. Here are seven options and what each is best for.',
  published: '2026-12-16',
  updated: '2026-12-16',
  category: 'Guides',
  occasions: ['wedding', 'birthday', 'griha-pravesh'],
  keywords: ['best online invitation maker india', 'best invitation maker', 'best digital invitation maker', 'best wedding invitation website india', 'invitation maker comparison', 'evite alternative india', 'best e invite maker for indian wedding'],
  readMinutes: 7,
  body: [
    {
      t: 'p',
      text: 'Short answer: for an Indian event that needs wording in an Indian language plus a card, a video and RSVPs together, look at Noyta. For full design control, use Canva. For a free wedding card with no sign-up, try The Wedding Company. For guests in the US who expect an email or text invitation, Evite and Paperless Post are the established names.',
    },
    { t: 'tip', text: 'We make Noyta, so we are not neutral. We checked the other companies’ own pages in December 2026, and we say where each one is the better choice. Prices and features change, so confirm them before you pay.' },

    { t: 'h2', id: 'table', text: 'At a glance' },
    {
      t: 'table',
      head: ['Tool', 'Best for', 'RSVP', 'Indian languages', 'Price model'],
      rows: [
        ['Noyta', 'Card, WhatsApp video and RSVP website from one form', 'Yes, per function', '12, with the wording written for you', 'Free to start; pay once per event'],
        ['Canva', 'Designing every detail yourself', 'Usually a separate form', 'Type your own text', 'Free plan; Pro subscription'],
        ['The Wedding Company', 'A free wedding card or video, without sign-up', 'Not mentioned; a website is planned', '11, per its launch announcement', 'Free'],
        ['Evite', 'US-style email and text invites, with Indian wedding designs', 'Yes, per event', 'Not stated', 'Free and Premium invitations'],
        ['Paperless Post', 'Designer-style cards with an Indian wedding collection', 'Yes', 'Not stated', 'Coins per event, or a yearly plan; some free designs'],
        ['Greetings Island', 'Simple templates to download or print', 'Yes, online RSVP', 'Not stated', 'Free templates; paid premium and membership'],
        ['Partiful', 'Casual parties shared by link', 'Yes', 'Not stated', 'Free to create'],
      ],
    },

    { t: 'h2', id: 'choose', text: 'How to choose: five questions' },
    {
      t: 'ol',
      items: [
        'Which language will your guests read? If elders need Hindi, Tamil or Gujarati, check that the tool writes or at least displays that script well.',
        'Do you need replies? A picture or a video cannot count guests. Look for built-in RSVP.',
        'How many functions are there? With haldi, sangeet, wedding and reception, you need separate replies for each.',
        'How will you send it? Most families in India use WhatsApp. Some US tools are built around email and text messages.',
        'What is the total cost for your guest count? Per-guest pricing suits 30 people, not 500.',
      ],
    },

    { t: 'h2', id: 'noyta', text: '1. Noyta' },
    {
      t: 'p',
      text: `Noyta is an Indian invitation maker. You fill in one form and get a matching image card, a 9:16 WhatsApp video and a website with the schedule, maps and RSVP for each function. It covers weddings and more than 50 other occasions, from griha pravesh and mundan to birthdays and festivals. A free account includes ${FREE_PLAN.images} image cards and ${FREE_PLAN.videos} video with a small mark, and a website that ${FREE_PLAN.siteVisitors} people can open in full. Removing the mark is a one-time payment per event; a card is ${rupees(PRODUCTS.card.pricePaise)}.`,
    },
    {
      t: 'p',
      text: 'Not for you if: you want to place every element by hand on a custom layout, or you need a company to print and post cards for you. It is also a newer, smaller service than most of the others here.',
    },

    { t: 'h2', id: 'canva', text: '2. Canva' },
    {
      t: 'p',
      text: 'Canva is a general design tool with a very large template library, including many Indian wedding cards. It gives the most freedom, and it is the best choice if you also need menu cards, signs and social posts. You write the text yourself, and a card, a video and a website are separate designs, so a change of time has to be made in each one.',
    },

    { t: 'h2', id: 'twc', text: '3. The Wedding Company' },
    {
      t: 'p',
      text: 'This wedding planning company announced a free invitation maker in December 2026. According to the announcement, it needs no sign-up, supports 11 languages, and lets you download an HD image, a print-ready PDF or a video. It is for weddings only, and a wedding website is described as planned. A sensible first stop if a free wedding card is all you need.',
    },

    { t: 'h2', id: 'evite', text: '4. Evite' },
    {
      t: 'p',
      text: 'Evite is one of the best-known invitation services in the US. It has a section of Indian wedding designs, tracks RSVPs for each event separately, and sends by email or text. Its page does not mention WhatsApp or Indian languages, so it suits guests in North America better than family in India.',
    },

    { t: 'h2', id: 'paperless', text: '5. Paperless Post' },
    {
      t: 'p',
      text: 'Paperless Post is known for elegant card designs, and has an Indian wedding collection with mehndi, haldi and sangeet cards. You pay with Coins, so the cost rises with the guest list and the options you choose. It is a good fit for a smaller, design-led event with guests who use email.',
    },

    { t: 'h2', id: 'greetings-island', text: '6. Greetings Island' },
    {
      t: 'p',
      text: 'A simple template site: pick a design, change the text, then download an image or PDF, print it at home or share it online with RSVP. It lists Indian, haldi and mehndi themes. It is quick for a single card in English.',
    },

    { t: 'h2', id: 'partiful', text: '7. Partiful' },
    {
      t: 'p',
      text: 'Partiful makes a free event page that you share by link, with RSVP tracking and text updates to guests. It is made for casual parties, not formal family invitations, and it is mostly used in the US.',
    },

    { t: 'h2', id: 'by-need', text: 'Which one for which event?' },
    {
      t: 'table',
      head: ['You need', 'Start with'],
      rows: [
        ['A Hindi or regional-language shaadi card with a video', 'Noyta or The Wedding Company'],
        ['RSVPs for haldi, sangeet, wedding and reception', 'Noyta; Evite if guests are mostly in the US'],
        ['A fully custom layout', 'Canva'],
        ['A griha pravesh, mundan or puja invitation', 'Noyta, or a Canva template'],
        ['A casual birthday with friends abroad', 'Partiful or Evite'],
        ['A card to print at home today', 'Greetings Island or Canva'],
      ],
    },
    { t: 'cta', text: 'See how your own names look before you choose. Previews are free.', href: '/create', label: 'Try Noyta free' },
  ],
  faq: [
    ['Which is the best online invitation maker for an Indian wedding?', 'If you need Indian-language wording, a WhatsApp video and RSVPs for several functions, Noyta covers all three. Canva is better for a custom design, and The Wedding Company offers a free card without sign-up.'],
    ['Is there an Evite alternative for India?', 'Yes. Noyta is built around WhatsApp and Indian languages, with RSVP for each function. Evite sends mainly by email and text message.'],
    ['Which invitation maker is completely free?', 'The Wedding Company describes its invitation maker as free, and Partiful pages are free to create. Canva, Evite, Greetings Island and Noyta have free options with paid upgrades.'],
    ['Which invitation makers include RSVP?', 'Noyta, Evite, Paperless Post, Greetings Island and Partiful all offer RSVP. Noyta and Evite track replies for each wedding function separately.'],
  ],
};
