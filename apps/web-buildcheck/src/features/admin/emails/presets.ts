import type { AudienceSpec, AutomationTrigger, AutomationTriggerConfig } from '@cardai/shared';
import { EMPTY_MESSAGE, type MessageDraft } from './message-draft';

export interface CampaignPreset {
  id: string;
  label: string;
  hint: string;
  message: MessageDraft;
  audience: AudienceSpec;
}

const m = (p: Partial<MessageDraft>): MessageDraft => ({ ...EMPTY_MESSAGE, ctaLabel: '', ctaUrl: '', ...p });

/** First drafts for the "New email" picker. Every field stays editable. */
export const CAMPAIGN_PRESETS: CampaignPreset[] = [
  {
    id: 'offer',
    label: 'Offer or sale',
    hint: 'Coupon or limited-time discount.',
    audience: { segment: 'all' },
    message: m({
      type: 'offer',
      subject: '{{firstName|Hey}}, 25% off your next invitation',
      preheader: 'This week only. Card, video and website invitations.',
      heading: 'A little something for your next celebration',
      body: 'Planning a wedding, griha pravesh or birthday? For the next 7 days everything is **25% off**.\n\n- Card, video and website invitations\n- Ready in about two minutes\n- Share on WhatsApp in a tap',
      ctaLabel: 'Browse designs',
      ctaUrl: '/templates',
    }),
  },
  {
    id: 'update',
    label: 'Product update',
    hint: 'A new feature people can use today.',
    audience: { segment: 'active', days: 90 },
    message: m({
      type: 'update',
      subject: 'New: send RSVP reminders on WhatsApp in one tap',
      preheader: 'Plus a faster editor and 12 new wedding designs.',
      heading: 'What’s new on Noyta',
      body: '## RSVP reminders in one tap\nGuests who have not replied get a polite reminder on WhatsApp. You pick the message, we do the rest.\n\n## A faster editor\nDesigns open twice as fast on phones, even on slow connections.\n\n> **Already have an invitation?**\n> Open your guest list to try reminders now.',
      ctaLabel: 'Open my invitations',
      ctaUrl: '/dashboard',
    }),
  },
  {
    id: 'bug',
    label: 'Bug fix notice',
    hint: 'Tell affected people what happened and what we fixed.',
    audience: { segment: 'emails' },
    message: m({
      type: 'bug_report',
      subject: 'We fixed an issue with your invitation',
      preheader: 'What happened, what we did, and what you need to do (nothing).',
      heading: 'Sorry about that, it’s fixed',
      body: 'Between **12 and 14 December**, some guests saw the wrong date on invitation websites. Your invitation was one of them.\n\n> **What we did**\n> We fixed the problem and corrected every affected invitation. Guests now see the right date.\n\nYou do not need to do anything. If anything still looks wrong, just reply to this email and we will help.',
      ctaLabel: 'Check my invitation',
      ctaUrl: '/dashboard',
    }),
  },
  {
    id: 'incident',
    label: 'Downtime / maintenance',
    hint: 'Planned maintenance or an outage update.',
    audience: { segment: 'with_invitation' },
    message: m({
      type: 'incident',
      subject: 'Planned maintenance on Sunday, 2–3 am',
      preheader: 'Invitation websites stay online. The editor pauses for about an hour.',
      heading: 'Short maintenance this Sunday',
      body: 'We are upgrading our servers on **Sunday between 2 and 3 am IST**.\n\n- Invitation websites and RSVPs keep working\n- The editor and checkout pause for up to an hour\n\nNo action is needed from you.',
    }),
  },
  {
    id: 'policy',
    label: 'Policy or terms change',
    hint: 'Privacy, terms or pricing changes.',
    audience: { segment: 'all' },
    message: m({
      type: 'policy',
      subject: 'We are updating our privacy policy',
      preheader: 'The changes take effect on 1 January.',
      heading: 'An update to our privacy policy',
      body: 'We are making our privacy policy clearer. The changes take effect on **1 January**.\n\n- Plain-language summary at the top\n- How long we keep guest lists after your event\n- How to download or delete your data\n\nYou can read the full policy any time.',
      ctaLabel: 'Read the policy',
      ctaUrl: '/privacy',
    }),
  },
  {
    id: 'survey',
    label: 'Feedback request',
    hint: 'Ask paying customers for a review or a quick survey.',
    audience: { segment: 'paid' },
    message: m({
      type: 'survey',
      subject: '{{firstName|Hi}}, how did your invitation go?',
      preheader: 'Two minutes, five questions. It really helps.',
      heading: 'Tell us how it went',
      body: 'You used Noyta for **{{latestInvitation}}**. We would love to hear what worked and what did not.\n\nIt takes two minutes.',
      ctaLabel: 'Answer 5 questions',
      ctaUrl: 'https://',
    }),
  },
  {
    id: 'report',
    label: 'Invitation analytics',
    hint: 'Each host gets their own views, RSVPs and wishes.',
    audience: { segment: 'with_invitation' },
    message: m({
      type: 'invitation_report',
      subject: 'How {{eventTitle|your invitation}} is doing this week',
      preheader: 'Views, guests reached, RSVPs and new wishes.',
      heading: 'Your invitation report',
      body: 'Here is what your guests have been up to over the last 7 days.\n\n> **Tip**\n> Guests who have not replied yet can get a gentle reminder from your guest list.',
    }),
  },
  {
    id: 'newsletter',
    label: 'Newsletter',
    hint: 'Monthly roundup of designs and stories.',
    audience: { segment: 'all' },
    message: m({
      type: 'newsletter',
      subject: 'This month on Noyta: 18 new designs and a wedding story',
      preheader: 'Haldi, sangeet and Diwali designs, plus tips from real hosts.',
      heading: 'This month on Noyta',
      body: '## New designs\nEighteen new designs for haldi, sangeet and Diwali parties.\n\n[[See new designs|/templates]]\n\n## Story of the month\nHow one family invited 600 guests across three cities without a single printed card.\n\n## Tip\nAdd a map pin to your website: guests open it from WhatsApp on the day.',
      ctaLabel: 'Start an invitation',
      ctaUrl: '/create',
    }),
  },
];

export interface AutomationPreset {
  id: string;
  name: string;
  hint: string;
  trigger: AutomationTrigger;
  config: AutomationTriggerConfig;
  audience: AudienceSpec;
  message: MessageDraft;
}

/** Ready-made automations, created switched off so the admin can review them first. */
export const AUTOMATION_PRESETS: AutomationPreset[] = [
  {
    id: 'weekly-report',
    name: 'Weekly invitation report',
    hint: 'Every Monday, each host gets views, RSVPs and wishes for their invitations.',
    trigger: 'recurring',
    config: { cadence: 'weekly', weekday: 1, hour: 10, skipQuiet: true },
    audience: { segment: 'with_invitation' },
    message: m({
      type: 'invitation_report',
      subject: 'Your invitation this week: here are the numbers',
      preheader: 'Views, guests reached, RSVPs and new wishes.',
      heading: 'Your weekly invitation report',
      body: 'Here is how your invitation did over the last 7 days.\n\n> **Tip**\n> Guests who have not replied yet can get a gentle WhatsApp reminder from your guest list.',
    }),
  },
  {
    id: 'countdown',
    name: '7 days to go: host checklist',
    hint: 'A week before the event: their numbers plus a last-week checklist.',
    trigger: 'event_upcoming',
    config: { days: 7 },
    audience: { segment: 'all' },
    message: m({
      type: 'invitation_report',
      subject: '{{daysToEvent}} days to {{eventTitle}}: your guest update',
      preheader: 'Who is coming, who has not replied, and a quick checklist.',
      heading: 'One week to go',
      body: '**{{eventTitle}}** is on **{{eventDate}}**. Here is where your guest list stands.\n\n## Last-week checklist\n1. Remind guests who have not replied\n2. Add the venue map pin to your website\n3. Share the event-day check-in link with whoever is at the gate',
      ctaLabel: 'Open guest list',
      ctaUrl: '{{eventLink}}',
    }),
  },
  {
    id: 'no-invite',
    name: 'Nudge: no invitation yet',
    hint: 'Two days after sign-up, for people who have not created an invitation.',
    trigger: 'signup',
    config: { days: 2 },
    audience: { segment: 'no_invitation' },
    message: m({
      type: 'tips',
      subject: '{{firstName|Hi}}, your first invitation takes two minutes',
      preheader: 'Pick a design, add the date and venue, share on WhatsApp.',
      heading: 'Let’s make your first invitation',
      body: 'Most hosts finish their first invitation in about two minutes:\n\n1. Pick a design for your occasion\n2. Add names, date and venue\n3. Share the card, video or website on WhatsApp',
      ctaLabel: 'Create my invitation',
      ctaUrl: '/create',
    }),
  },
  {
    id: 'thank-you',
    name: 'After the event: thank-you + review',
    hint: 'The day after the event: thank guests, ask for a review.',
    trigger: 'event_finished',
    config: { days: 1 },
    audience: { segment: 'all' },
    message: m({
      type: 'survey',
      subject: 'Congratulations on {{eventTitle}}!',
      preheader: 'Send your guests a thank-you, and tell us how it went.',
      heading: 'We hope it was wonderful',
      body: 'Congratulations on **{{eventTitle}}**. Two things you might like to do now:\n\n- Send every guest a thank-you message from your guest list\n- Download the wishes your guests left on your website\n\nAnd if you have a minute, tell us how Noyta worked for you.',
      ctaLabel: 'Open my invitation',
      ctaUrl: '{{eventLink}}',
    }),
  },
  {
    id: 'first-purchase',
    name: 'Thanks for your first purchase',
    hint: 'Right after the first paid order: what they unlocked and how to use it.',
    trigger: 'first_purchase',
    config: { days: 0 },
    audience: { segment: 'all' },
    message: m({
      type: 'update',
      subject: 'Thank you, {{firstName|friend}}! Here is what you unlocked',
      preheader: 'Make the most of your invitation in three steps.',
      heading: 'Thank you for choosing Noyta',
      body: 'Your purchase is ready to use. Three things hosts love:\n\n1. Personal links for each guest, so you see who opened it\n2. RSVP reminders on WhatsApp\n3. The wishes wall on your website',
      ctaLabel: 'Open my invitations',
      ctaUrl: '/dashboard',
    }),
  },
  {
    id: 'inactive-30',
    name: 'Win back: 30 days inactive',
    hint: 'People who have not visited for 30 days.',
    trigger: 'inactive',
    config: { days: 30 },
    audience: { segment: 'all' },
    message: m({
      type: 'offer',
      subject: 'New designs since your last visit, {{firstName|friend}}',
      preheader: 'Fresh wedding, festival and birthday designs.',
      heading: 'A lot has changed since you were here',
      body: 'We have added new designs for weddings, festivals and birthdays, plus video invitations with music.',
      ctaLabel: 'See what is new',
      ctaUrl: '/templates',
    }),
  },
  {
    id: 'monthly-newsletter',
    name: 'Monthly newsletter',
    hint: 'First of every month to everyone opted in.',
    trigger: 'recurring',
    config: { cadence: 'monthly', monthday: 1, hour: 11 },
    audience: { segment: 'all' },
    message: m({
      type: 'newsletter',
      subject: 'This month on Noyta',
      preheader: 'New designs, tips and stories from real hosts.',
      heading: 'This month on Noyta',
      body: '## New designs\nWrite about the newest designs here.\n\n## Tip of the month\nWrite one useful tip here.',
      ctaLabel: 'Browse designs',
      ctaUrl: '/templates',
    }),
  },
];
