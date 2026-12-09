import { FREE_PLAN, PRODUCTS } from '@cardai/shared';
import type { BlogPost } from '../types';

/** Prices come from the product list, so this post can never quote an old price. */
const rupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN')}`;
const card = rupees(PRODUCTS.card.pricePaise);
const video = rupees(PRODUCTS.video.pricePaise);
const site = rupees(PRODUCTS.website.pricePaise);
const combo = rupees(PRODUCTS.combo.pricePaise);

export const post: BlogPost = {
  slug: 'noyta-vs-canva-wedding-invitation',
  title: 'Noyta vs Canva for Indian Wedding Invitations',
  h1: 'Noyta vs Canva: which is better for an Indian wedding invitation?',
  description:
    'Noyta vs Canva for Indian wedding invites: card, WhatsApp video, RSVP website, 12 languages, price and effort compared honestly, and when to pick each.',
  excerpt:
    'Canva is a general design tool with thousands of templates; Noyta is built only for Indian invitations and turns one form into a card, a WhatsApp video and an RSVP website. Here is an honest side-by-side, and when each one is the better choice.',
  published: '2026-12-09',
  updated: '2026-12-09',
  category: 'Guides',
  occasions: ['wedding'],
  keywords: [
    'noyta vs canva',
    'canva alternative for wedding invitation',
    'canva alternative india',
    'best wedding invitation maker india',
    'wedding invitation video maker for whatsapp',
    'invitation maker with rsvp',
    'hindi wedding invitation maker',
  ],
  readMinutes: 6,
  body: [
    {
      t: 'p',
      text: 'Short answer: if you want full creative control and already know Canva, Canva is a great tool. If you want a finished Indian wedding invitation — card, WhatsApp video and an RSVP website with every function — from one set of details in a few minutes, Noyta is built for exactly that. Both have free plans, so you can try each before paying.',
    },
    { t: 'tip', text: 'We make Noyta, so read this as our view. We have tried to be fair: Canva is excellent at what it is designed for, and we say where it is the better choice.' },

    { t: 'h2', id: 'at-a-glance', text: 'Noyta vs Canva at a glance' },
    {
      t: 'table',
      head: ['', 'Noyta', 'Canva'],
      rows: [
        ['What it is', 'Invitation maker for Indian events only', 'General design tool for any kind of design'],
        ['How you make an invite', 'Fill one form (names, functions, venue); the design is laid out for you', 'Pick a template and edit every text box, page and element yourself'],
        ['Outputs from one set of details', 'Image card, 9:16 WhatsApp video and invitation website, all matching', 'Each design is separate; a card, a video and a website are made one by one'],
        ['RSVP', 'Built in, per function (Haldi, Mehendi, Sangeet, wedding, reception), with personal guest links', 'Not built in for invitations; usually a link to a separate form'],
        ['Indian languages', '12 languages, with wording written for each occasion', 'Many Hindi and regional templates; you write or paste the wording'],
        ['Wedding functions', 'Each function with its own date, time and venue map', 'Added by hand as text on each page'],
        ['Design freedom', 'Choose a design, colours, photos and wording; layouts are fixed', 'Complete freedom over every element'],
        ['Price model', `Free to try; pay once per event (card ${card}, video ${video}, website ${site})`, 'Free plan; premium templates and elements need a Canva Pro subscription'],
      ],
    },

    { t: 'h2', id: 'effort', text: 'Time and effort' },
    {
      t: 'p',
      text: 'With Canva you start from a template and change each text box: both families’ names, every function and its timing, the venue, and the RSVP line — then repeat it all for the video and any other pages. It is flexible, but a full Indian wedding with five functions can take an evening, and the most common mistake is a date that was updated on the card but not on the video.',
    },
    {
      t: 'p',
      text: 'With Noyta you type (or speak) the details once. The card, the video and the website are all built from the same details, so a change to the Sangeet time updates everywhere. Most people have all three ready in a few minutes.',
    },
    { t: 'cta', text: 'Try it with your own names and dates — it is free to make and preview.', href: '/create', label: 'Make a wedding invitation' },

    { t: 'h2', id: 'rsvp', text: 'RSVP and guest management' },
    {
      t: 'p',
      text: 'This is the biggest difference. A Canva design is a picture, a video or a page: it cannot know who is coming. Families usually add a Google Form or ask guests to reply on WhatsApp, then count by hand.',
    },
    {
      t: 'ul',
      items: [
        'Noyta’s invitation website collects RSVPs for each function separately, with headcount.',
        'Personal guest links greet each family by name, so you can see who has opened the invitation and replied.',
        'The venue map, directions and timings live on the same page, so guests stop asking “where is the Mehendi?”.',
      ],
    },

    { t: 'h2', id: 'languages', text: 'Hindi and regional languages' },
    {
      t: 'p',
      text: 'Canva has many Hindi wedding templates, and you can type in any script it supports — but the wording is yours to write. Noyta writes the invitation for you in English, Hindi, Marathi, Gujarati, Tamil, Telugu, Kannada, Malayalam, Bengali, Punjabi, Odia or Urdu, using the traditional phrasing for that occasion (for example the shubh vivah opening on a Hindi shaadi card), and you can edit every line.',
    },

    { t: 'h2', id: 'price', text: 'Price' },
    {
      t: 'p',
      text: `Canva’s free plan is generous, and many invitation templates are free. Premium templates, elements and some features need Canva Pro, which is a monthly or yearly subscription (check canva.com for the current price in India).`,
    },
    {
      t: 'p',
      text: `Noyta has no subscription. A free account can make ${FREE_PLAN.images} watermarked image cards, ${FREE_PLAN.videos} video and a website, so you can share without paying. To remove the watermark you pay once for that event: the card is ${card}, the video ${video}, the website ${site}, or all three plus a print-ready PDF for ${combo}.`,
    },

    { t: 'h2', id: 'pick-canva', text: 'When Canva is the better choice' },
    {
      t: 'ul',
      items: [
        'You want a completely custom, one-of-a-kind layout and enjoy designing.',
        'You already pay for Canva Pro and use it for other things.',
        'You need matching designs beyond the invitation — menu cards, signage, welcome boards, Instagram posts.',
        'Your event is not an Indian family occasion, or you only need a single image.',
      ],
    },

    { t: 'h2', id: 'pick-noyta', text: 'When Noyta is the better choice' },
    {
      t: 'ul',
      items: [
        'You want the card, the WhatsApp video and a website with RSVP, all matching, without designing.',
        'Your wedding has several functions, each with its own time and venue.',
        'You want the wording in Hindi or another Indian language written for you.',
        'You would rather pay once for one event than keep a subscription.',
        'You need RSVPs and a headcount per function, not just a picture.',
      ],
    },
    {
      t: 'p',
      text: 'Many families use both: Noyta for the invitation and RSVPs, and Canva for menu cards and wedding-day signage.',
    },
    { t: 'cta', text: 'See the wedding designs — each one works as a card, a video and a website.', href: '/templates', label: 'Browse wedding designs' },
  ],
  faq: [
    ['Is Noyta a Canva alternative for wedding invitations?', 'Yes, for invitations. Noyta only makes invitations for Indian events, so it does fewer things than Canva, but it turns one form into a card, a WhatsApp video and an RSVP website without any design work.'],
    ['Can I collect RSVPs with Canva?', 'Not inside a Canva invitation. Most people add a link to a separate form or count replies on WhatsApp. Noyta’s invitation website collects RSVPs for each function.'],
    ['Which is cheaper, Noyta or Canva?', `Both can be used free. Canva charges a subscription for Pro features; Noyta charges once per event, for example ${card} for an HD card without watermark.`],
    ['Does Noyta support Hindi wedding cards?', 'Yes. Noyta writes and lays out invitations in Hindi and 11 other Indian languages, and you can edit every line.'],
  ],
};
