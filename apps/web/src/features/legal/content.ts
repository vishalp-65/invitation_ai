import { FREE_PLAN } from '@cardai/shared';
import { operatorName, POLICY } from './policy';

/**
 * Trust pages: about, contact, privacy, terms, refund policy. Every statement must hold in the
 * product (self-serve export and deletion in Settings, Razorpay payments, first-party analytics,
 * pay once per event). Business choices live in ./policy.ts.
 */
export interface LegalSection {
  id: string;
  h2: string;
  paras: string[];
  list?: string[];
}

export interface LegalDoc {
  slug: LegalSlug;
  /** <title> before " · Noyta". */
  title: string;
  /** Meta description, 120–160 characters. */
  description: string;
  h1: string;
  intro: string;
  sections: LegalSection[];
}

export const LEGAL_SLUGS = ['about', 'contact', 'privacy', 'terms', 'refund-policy'] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

const op = operatorName();
const mail = POLICY.email;

const ABOUT: LegalDoc = {
  slug: 'about',
  title: 'About Noyta: Invitations for Every Indian Family',
  description: 'Noyta (न्योता, “an invitation”) makes invitation cards, WhatsApp videos and RSVP websites for Indian families, in 12 languages and every tradition.',
  h1: 'About Noyta',
  intro:
    'Noyta comes from न्योता (also written न्यौता, nyota or neota) — the Hindi word for an invitation. We are not connected to other businesses that use the name Nyota. We make it simple for any family to invite people properly: a card that looks printed, a video that plays well on WhatsApp, and a website where guests reply for each function.',
  sections: [
    {
      id: 'what',
      h2: 'What we make',
      paras: [
        'You write the details once — names, functions, dates and venues — by typing or speaking. Noyta writes the wording in your language and script, lays it out on a design, and gives you three things that match: an HD card and print-ready PDF, a 9:16 video under 16 MB for WhatsApp, and an invitation website with maps and RSVPs.',
        'Weddings are the biggest part of what people make, but the same tools cover engagements, griha pravesh, birthdays, pujas, naamkaran, mundan, anniversaries, shop openings and more.',
      ],
    },
    {
      id: 'principles',
      h2: 'What we care about',
      paras: ['A few rules shape every part of the product:'],
      list: [
        'Every tradition gets its own blessing line: the card follows your family’s faith, not the design.',
        'Twelve Indian languages, written in the right script, not transliterated as an afterthought.',
        'Your guest list is yours. We don’t sell it, show your guests ads, or message them unless you ask.',
        `Free to start: a free account makes ${FREE_PLAN.images} image cards and ${FREE_PLAN.videos} video. You pay once per event only if you want more — never a subscription.`,
        'It has to work on the phones people actually use, on slow connections, without an app.',
      ],
    },
    {
      id: 'contact',
      h2: 'Talk to us',
      paras: [`Questions, ideas or something not working? Write to ${mail} — a person reads every message.`],
    },
  ],
};

const CONTACT: LegalDoc = {
  slug: 'contact',
  title: 'Contact Noyta: Support, Payments and Privacy',
  description: `Contact Noyta support at ${mail} for help with invitations, payments, refunds, privacy requests or complaints. We reply within ${POLICY.acknowledgeWithin}.`,
  h1: 'Contact us',
  intro: `The fastest way to reach us is email: ${mail}. We acknowledge every message within ${POLICY.acknowledgeWithin}.`,
  sections: [
    {
      id: 'help',
      h2: 'Help with an invitation',
      paras: [
        'Tell us the invitation’s link or the email you signed in with, and what you expected to happen. A screenshot helps. Many answers are already in the FAQ.',
      ],
    },
    {
      id: 'payments',
      h2: 'Payments and refunds',
      paras: [
        `For a payment question or a refund, send the order ID from your receipt email. Refunds follow our refund policy: ask within ${POLICY.refundWindowDays} days of paying.`,
      ],
    },
    {
      id: 'privacy',
      h2: 'Privacy requests',
      paras: [
        'You can download all your data or delete your account yourself in Settings. For anything else about your personal data, write to us from the email on your account.',
      ],
    },
    {
      id: 'grievance',
      h2: 'Grievance Officer',
      paras: [
        `Under the Information Technology Rules, 2021 and the Digital Personal Data Protection Act, 2023, complaints about content or personal data go to our Grievance Officer${POLICY.grievanceOfficer ? `, ${POLICY.grievanceOfficer}` : ''}, at ${mail}. We acknowledge complaints within ${POLICY.acknowledgeWithin} and resolve them within ${POLICY.resolveWithin}.`,
        ...(POLICY.address ? [`Postal address: ${POLICY.address}.`] : []),
      ],
    },
  ],
};

const PRIVACY: LegalDoc = {
  slug: 'privacy',
  title: 'Privacy Policy: How Noyta Handles Your Data',
  description: 'What Noyta collects, why, who processes it, how long we keep it, and how to download or delete your data. No ads, and we never sell guest lists.',
  h1: 'Privacy policy',
  intro: `This policy explains what ${op} collects when you use noyta.in, why, and the choices you have. In short: we collect what it takes to make and share your invitation, we never sell it, and you can download or delete it yourself at any time.`,
  sections: [
    {
      id: 'collect',
      h2: 'What we collect',
      paras: ['We collect only what the product needs:'],
      list: [
        'Account: your email address or WhatsApp number (whichever you sign in with), and your name and photo if you use Google sign-in. There are no passwords.',
        'Invitation details you enter: names, families, dates, venues, wording, photos and music you upload.',
        'Guest information you add or guests send: names, phone numbers, replies, headcount and meal choices, and wishes or photos guests share.',
        'Payments: the order, amount and status. Card, UPI and bank details go straight to our payment provider; we never see or store them.',
        'Usage: pages visited and actions taken, the device type, and a coarse location (country, state, city) read from the hosting network. We do not store IP addresses for analytics.',
      ],
    },
    {
      id: 'use',
      h2: 'How we use it',
      paras: ['To run the service and nothing unrelated:'],
      list: [
        'Make your cards, videos and websites, and show your invitation to the people you send it to.',
        'Sign you in, keep your account secure, and send emails you need (sign-in codes, receipts, security alerts).',
        'Send messages to guests only when you ask us to, such as reminders or follow-ups.',
        'Understand which features work so we can improve them, using our own first-party analytics.',
        'Send occasional offers only if you have not unsubscribed; every such email has a one-click unsubscribe.',
      ],
    },
    {
      id: 'ai',
      h2: 'AI features',
      paras: [
        'When you ask AI to write wording, read a card you upload, or paint a background, the text or image you provide is sent to the AI model provider to produce the result. It is used to answer that request, not to advertise to you, and you can edit or discard what it produces.',
      ],
    },
    {
      id: 'share',
      h2: 'Who processes your data',
      paras: ['We use trusted providers to run Noyta. Each gets only what its job needs:'],
      list: [
        'Payments: Razorpay.',
        'Sign-in: Google (only if you choose Google sign-in) and WhatsApp (for codes sent to your number).',
        'Email delivery: Resend.',
        'Hosting, database and file storage: Vercel, Neon, Upstash and DigitalOcean.',
        'AI models: accessed through OpenRouter for the AI features above.',
        'Maps and videos on invitation websites: Google Maps and YouTube load only when an invitation uses them.',
      ],
    },
    {
      id: 'never',
      h2: 'What we never do',
      paras: ['We do not sell personal data, we do not show ads to you or your guests, and invitation pages are kept out of search engines.'],
    },
    {
      id: 'retention',
      h2: 'How long we keep it',
      paras: [
        'Your account and invitations stay until you delete them. When you delete an invitation, its details, guest list and files are erased; we keep only the order record that tax law requires.',
        `Analytics events are deleted after ${POLICY.analyticsMonths} months. Payment records are kept as long as Indian tax and accounting law requires.`,
      ],
    },
    {
      id: 'rights',
      h2: 'Your rights and choices',
      paras: [
        'Under the Digital Personal Data Protection Act, 2023 you can access, correct and erase your personal data. In Settings you can download everything we hold about you as one file, and delete your account with a confirmation code. For anything else, or to nominate someone to act for you, write to us.',
      ],
    },
    {
      id: 'cookies',
      h2: 'Cookies and local storage',
      paras: ['We use a small number of first-party cookies and browser storage, and no advertising cookies:'],
      list: [
        'Sign-in cookies that keep you logged in securely.',
        'Your chosen language, and the light or dark theme (stored on your device).',
        'A key that lets a guest reopen a protected invitation without re-entering it.',
        'A first-party visitor ID and coarse location for our own analytics.',
      ],
    },
    {
      id: 'children',
      h2: 'Children',
      paras: ['Accounts are for people aged 18 and over. Invitations can mention children (a birthday, a naamkaran), but the account belongs to the adult who creates it.'],
    },
    {
      id: 'security',
      h2: 'Security',
      paras: ['Data travels over HTTPS, sign-in uses one-time codes instead of passwords, and access inside Noyta is limited to the people who need it to support you.'],
    },
    {
      id: 'changes',
      h2: 'Changes and contact',
      paras: [
        `If we change this policy in a way that matters, we will tell you by email or on the site before it applies. Questions or complaints: ${mail}${POLICY.grievanceOfficer ? ` (Grievance Officer: ${POLICY.grievanceOfficer})` : ''}.`,
      ],
    },
  ],
};

const TERMS: LegalDoc = {
  slug: 'terms',
  title: 'Terms of Service: Using Noyta',
  description: 'The terms for using Noyta’s invitation cards, videos and websites: accounts, one-time payments per event, your content, designs, AI wording and liability.',
  h1: 'Terms of service',
  intro: `These terms are an agreement between you and ${op} for using noyta.in. By creating an account or making an invitation, you accept them.`,
  sections: [
    {
      id: 'service',
      h2: 'The service',
      paras: [
        'Noyta lets you make invitation cards, videos and websites, share them, and collect replies from guests. Free features have limits and carry a small “Made with Noyta” mark; paid features are bought once per event and listed on the pricing page.',
      ],
    },
    {
      id: 'account',
      h2: 'Your account',
      paras: ['You must be 18 or older. Keep access to the email or WhatsApp number you sign in with, since sign-in codes go there. You are responsible for what is made from your account, including by co-hosts you invite.'],
    },
    {
      id: 'payments',
      h2: 'Payments',
      paras: [
        'Prices are shown in Indian rupees before you pay and include applicable taxes unless stated. Payments are one-time for a single event — there is no subscription and nothing renews. Payments are processed by Razorpay. Refunds follow our refund policy.',
      ],
    },
    {
      id: 'content',
      h2: 'Your content',
      paras: [
        'You own what you put into Noyta: names, wording, photos, music and guest lists. You give us permission to store, process and display it only to provide the service to you and the people you share with.',
        'Only upload photos, music and text you have the right to use, and only add guests who would expect to hear from you.',
      ],
    },
    {
      id: 'designs',
      h2: 'Designs',
      paras: [
        'Designs remain the property of Noyta or the designer who made them. You may use them for your own event — to share, post and print your invitation — but not resell or extract the designs themselves.',
      ],
    },
    {
      id: 'ai',
      h2: 'AI-written wording and art',
      paras: ['AI helps write wording and create backgrounds. Check names, dates, venues and spellings before you share or print: you are responsible for the final invitation.'],
    },
    {
      id: 'conduct',
      h2: 'Acceptable use',
      paras: ['Do not use Noyta to:'],
      list: [
        'Send spam, or message people who have not agreed to hear from you.',
        'Share content that is unlawful, hateful, sexual, or that infringes someone else’s rights.',
        'Impersonate someone, or make an invitation for an event that does not exist to mislead people.',
        'Break, overload or reverse-engineer the service, or scrape it.',
      ],
    },
    {
      id: 'availability',
      h2: 'Availability and changes',
      paras: ['We work to keep Noyta running and your files safe, but the service is provided as is. We may change or retire features; if a paid feature you bought for an upcoming event is removed, we will offer a fair alternative or a refund.'],
    },
    {
      id: 'liability',
      h2: 'Liability',
      paras: ['To the extent the law allows, our total liability for any claim is limited to the amount you paid for the event concerned. We are not liable for indirect losses, such as a guest missing a function because of wrong details entered in an invitation.'],
    },
    {
      id: 'ending',
      h2: 'Ending the agreement',
      paras: ['You can delete your account at any time in Settings. We may suspend accounts that break these terms, and will tell you why unless the law prevents it.'],
    },
    {
      id: 'law',
      h2: 'Law and disputes',
      paras: [`These terms are governed by the laws of India. Write to us first at ${mail} — most problems are solved there. Complaints go to our Grievance Officer as described on the contact page.`],
    },
  ],
};

const REFUND: LegalDoc = {
  slug: 'refund-policy',
  title: 'Refund and Cancellation Policy · Payments',
  description: `Noyta refund policy: one-time payments per event, refunds within ${POLICY.refundWindowDays} days if a paid feature did not work, duplicate charges always refunded. How to ask.`,
  h1: 'Refund and cancellation policy',
  intro: `Noyta is free to try, so you can preview every design with your own names before you pay. Payments are one-time, for one event. If something you paid for did not work, we will make it right.`,
  sections: [
    {
      id: 'eligible',
      h2: 'When you can get a refund',
      paras: [`Ask within ${POLICY.refundWindowDays} days of paying, and before the event date, if:`],
      list: [
        'A paid feature did not work as described and we could not fix it.',
        'You were charged twice for the same thing — duplicate charges are always refunded in full, whenever you notice.',
        'The payment went through but the purchase did not unlock.',
      ],
    },
    {
      id: 'not-eligible',
      h2: 'When refunds are not given',
      paras: ['Because files are delivered instantly, we do not refund a purchase that worked as described once its files have been downloaded or shared, or after the event has taken place. A change of mind about the design is not needed: you can switch designs and remake files for free.'],
    },
    {
      id: 'how',
      h2: 'How to ask',
      paras: [`Email ${mail} with the order ID from your receipt and a line about what went wrong. We reply within ${POLICY.acknowledgeWithin}.`],
    },
    {
      id: 'processing',
      h2: 'How refunds are paid',
      paras: [
        `Approved refunds go back to the original payment method through Razorpay and usually arrive within ${POLICY.refundProcessing}, depending on your bank. A full refund removes what the order unlocked; a partial refund keeps it.`,
      ],
    },
    {
      id: 'cancel',
      h2: 'Cancellation',
      paras: ['There is no subscription, so there is nothing to cancel: nothing renews and you are never charged again automatically. You can delete an invitation or your account at any time.'],
    },
  ],
};

export const LEGAL_DOCS: Record<LegalSlug, LegalDoc> = { about: ABOUT, contact: CONTACT, privacy: PRIVACY, terms: TERMS, 'refund-policy': REFUND };

export const legalHref = (slug: LegalSlug) => `/${slug}`;
