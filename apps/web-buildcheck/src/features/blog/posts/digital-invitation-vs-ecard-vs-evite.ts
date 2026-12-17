import type { BlogPost } from '../types';

export const post: BlogPost = {
  slug: 'digital-invitation-vs-ecard-vs-evite',
  title: 'What Is a Digital Invitation? E-Card vs E-Invite',
  h1: 'What is a digital invitation? E-card, e-invite and evite explained',
  description:
    'A digital invitation is sent as an image, video or link instead of paper. How it differs from an e-card, e-invite and evite, what it costs, and when to use each.',
  excerpt:
    'Digital invitation, e-invite, e-card, evite, online invitation: five names that overlap but do not always mean the same thing. Here is what each one means, the three formats they come in, and which to send.',
  published: '2026-12-16',
  updated: '2026-12-16',
  category: 'Guides',
  occasions: ['birthday', 'wedding', 'anniversary', 'griha-pravesh'],
  keywords: ['what is a digital invitation', 'digital invitation meaning', 'e card meaning', 'e invite meaning', 'evite meaning', 'e card vs e invite', 'digital invitation vs printed invitation', 'online invitation'],
  readMinutes: 5,
  body: [
    {
      t: 'p',
      text: 'A digital invitation is an invitation sent electronically, as an image, a video or a web link, instead of on paper. E-invite, e-invitation and online invitation mean the same thing. An e-card is broader: it can be an invitation or just a greeting. “Evite” is the name of one company, though many people in the US use it for any online invitation.',
    },
    { t: 'h2', id: 'terms', text: 'The terms side by side' },
    {
      t: 'table',
      head: ['Term', 'What it means', 'Does it ask guests to come?'],
      rows: [
        ['Digital invitation', 'Any invitation sent electronically', 'Yes'],
        ['E-invite / e-invitation', 'The same thing; the usual word in India', 'Yes'],
        ['E-card', 'Any card sent electronically, including birthday and festival greetings', 'Sometimes'],
        ['Evite', 'A US invitation company; used loosely for any online invitation', 'Yes'],
        ['Save the date', 'An early note with the date and city only; the invitation follows', 'Not yet'],
      ],
    },
    { t: 'h2', id: 'formats', text: 'The three formats' },
    { t: 'h3', text: '1. Image card' },
    {
      t: 'p',
      text: 'A picture that looks like a printed card. It opens everywhere, can be zoomed, saved and printed, and works for people who are not comfortable with links. It cannot be corrected once sent, and it cannot collect replies.',
    },
    { t: 'h3', text: '2. Video invitation' },
    {
      t: 'p',
      text: 'A short clip, usually 30 to 60 seconds, with names, dates and music. It gets more attention in a busy chat. The details go by quickly, so most people send a card or a link with it.',
    },
    { t: 'h3', text: '3. Web link' },
    {
      t: 'p',
      text: 'A page with the schedule, map and an RSVP form. It is the only format that can be updated after sending and that counts replies for you. Guests need an internet connection to open it.',
    },
    { t: 'cta', text: 'Make all three from one set of details, in any of 12 languages.', href: '/e-invitation-card-maker', label: 'Make a digital invitation' },

    { t: 'h2', id: 'vs-print', text: 'Digital invitation or printed card?' },
    {
      t: 'table',
      head: ['', 'Digital', 'Printed'],
      rows: [
        ['Time to reach guests', 'Minutes', 'Days, longer overseas'],
        ['Cost per extra guest', 'None or very little', 'Printing and delivery for each card'],
        ['Correcting a mistake', 'Easy on a web link; resend an image or video', 'Reprint'],
        ['Counting replies', 'Automatic with an RSVP link', 'Phone calls'],
        ['As a keepsake', 'Saved on a phone', 'Kept in the family for years'],
        ['For elders', 'Image card works; follow with a call', 'Often expected, and given by hand'],
      ],
    },
    {
      t: 'p',
      text: 'For birthdays, housewarmings and small functions, digital alone is now normal. For weddings, many families do both: a digital invitation for everyone, and a small print run for elders and close relatives.',
    },

    { t: 'h2', id: 'cost', text: 'What does a digital invitation cost?' },
    {
      t: 'p',
      text: 'Anything from nothing to the price of a designer. Free tools usually add a small mark or limit the number of guests. Some charge a subscription, some charge per guest, and some, including Noyta, charge once per event. A custom video from a freelancer or studio costs the most and takes days. Before paying, check three things: whether the mark goes away, whether there is a guest limit, and how long the link stays online.',
    },

    { t: 'h2', id: 'good', text: 'What makes a digital invitation work' },
    {
      t: 'ul',
      items: [
        'Text that can be read on a phone without zooming.',
        'A video small enough for the app you send it in, or it arrives blurred.',
        'The weekday next to the date, and the city next to the venue.',
        'One clear way to reply, with a date to reply by.',
        'A personal line typed above it. It is the part guests remember.',
      ],
    },
  ],
  faq: [
    ['What is the meaning of e-card?', 'An e-card is a card sent electronically, by email, messaging app or link. It may carry a greeting, such as a birthday wish, or an invitation.'],
    ['Is an e-invite the same as a digital invitation?', 'Yes. E-invite, e-invitation, digital invitation and online invitation all mean an invitation sent electronically.'],
    ['Is evite a brand or a general word?', 'Evite is a US company. Many people also use the word for any online invitation, much as they say “Xerox” for a photocopy.'],
    ['Can a digital invitation be printed?', 'Yes, if you have a print-quality file. A screenshot or a compressed WhatsApp image will look soft on paper, so download a PDF instead.'],
    ['Are digital invitations acceptable for weddings?', 'Yes, for most guests. Many families still call or visit elders and give them a printed card as well.'],
  ],
};
