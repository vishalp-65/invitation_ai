import type { BlogPost } from '../types';

/**
 * Dates: the Drik Panchang (New Delhi) based list that several 2027 guides agree on (96 dates).
 * Checked 2026-12-09 against mynaksh.com, astroyogi.com, velvetknot.in and destinationweddingsindia.com.
 * Weekdays computed, not copied. Timings deliberately left out: they change by city.
 */
export const post: BlogPost = {
  slug: 'vivah-muhurat-2027',
  title: 'Vivah Muhurat 2027: Shubh Marriage Dates by Month',
  h1: 'Vivah muhurat 2027: all shubh wedding dates, month by month',
  description:
    'All 96 shubh vivah muhurat dates in 2027 with weekdays and weekend picks, the months with no muhurat, and when to send save the dates and invitations.',
  excerpt:
    'Every Hindu wedding muhurat date in 2027 by month, with the weekday for each, the weekend dates that fill up first, the no-muhurat periods (Kharmas and Chaturmas), and an invitation timeline worked back from your date.',
  published: '2026-12-09',
  updated: '2026-12-09',
  category: 'Planning',
  occasions: ['wedding', 'engagement'],
  keywords: ['vivah muhurat 2027', 'shubh vivah muhurat 2027', 'marriage dates 2027', 'shadi muhurat 2027', 'wedding dates 2027 hindu calendar', 'शुभ विवाह मुहूर्त 2027'],
  readMinutes: 6,
  body: [
    {
      t: 'p',
      text: 'Most families fix the wedding date first and everything else (venue, caterer, the invitation) follows from it. 2027 has about 96 shubh vivah muhurat dates, spread over nine months. There are none from mid-July to early November, and none in the first half of January. Below is every date with its weekday, so you can see at a glance which ones fall on a weekend.',
    },
    {
      t: 'tip',
      text: 'These dates follow the widely used Drik Panchang calculation for New Delhi. Panchangs differ by region and tradition, and the exact lagna timing changes by city, so confirm the date and time with your family pandit before booking a venue.',
    },

    { t: 'h2', id: 'at-a-glance', text: '2027 at a glance' },
    {
      t: 'table',
      head: ['Month', 'Muhurat dates', 'Weekend dates'],
      rows: [
        ['January', '9', '24, 30, 31'],
        ['February', '13', '14, 21, 27, 28'],
        ['March', '7', '14'],
        ['April', '9', '18, 24, 25'],
        ['May', '18', '9, 15, 16, 22, 23, 30'],
        ['June', '16', '5, 12, 13, 19, 20, 26, 27'],
        ['July', '6', '11'],
        ['August – October', 'None (Chaturmas)', '–'],
        ['November', '11', '20, 21'],
        ['December', '7', '12'],
      ],
    },
    {
      t: 'p',
      text: 'May and June have the most dates, February is the busiest winter month, and weekend muhurats in any month book out first. If your guests travel, a weekend date saves them a day of leave; if your venue is in demand, a weekday muhurat is often easier and cheaper to get.',
    },

    { t: 'h2', id: 'winter', text: 'January to March 2027' },
    { t: 'p', text: 'The season opens on 15 January, the day after Makar Sankranti, when Kharmas ends. It runs to mid-March, then pauses for Kharmas again until mid-April.' },
    {
      t: 'table',
      head: ['Month', 'Dates (weekday)'],
      rows: [
        ['January', '15 Fri, 18 Mon, 19 Tue, 20 Wed, 24 Sun, 26 Tue, 27 Wed, 30 Sat, 31 Sun'],
        ['February', '2 Tue, 3 Wed, 9 Tue, 10 Wed, 11 Thu, 14 Sun, 15 Mon, 21 Sun, 22 Mon, 25 Thu, 26 Fri, 27 Sat, 28 Sun'],
        ['March', '1 Mon, 2 Tue, 3 Wed, 4 Thu, 9 Tue, 10 Wed, 14 Sun'],
      ],
    },
    { t: 'tip', text: 'A January or February 2027 wedding is only weeks away. Send the save the date to outstation guests now; trains and hotels around weekend muhurats fill up fast.' },

    { t: 'h2', id: 'summer', text: 'April to July 2027' },
    { t: 'p', text: 'The summer season starts again around 18 April and is the busiest stretch of the year, ending in mid-July when Chaturmas begins.' },
    {
      t: 'table',
      head: ['Month', 'Dates (weekday)'],
      rows: [
        ['April', '18 Sun, 19 Mon, 21 Wed, 23 Fri, 24 Sat, 25 Sun, 26 Mon, 27 Tue, 28 Wed'],
        ['May', '4 Tue, 7 Fri, 9 Sun, 13 Thu, 14 Fri, 15 Sat, 16 Sun, 17 Mon, 18 Tue, 19 Wed, 20 Thu, 21 Fri, 22 Sat, 23 Sun, 24 Mon, 25 Tue, 30 Sun, 31 Mon'],
        ['June', '1 Tue, 5 Sat, 9 Wed, 10 Thu, 11 Fri, 12 Sat, 13 Sun, 15 Tue, 16 Wed, 17 Thu, 19 Sat, 20 Sun, 21 Mon, 26 Sat, 27 Sun, 28 Mon'],
        ['July', '1 Thu, 7 Wed, 8 Thu, 9 Fri, 11 Sun, 12 Mon'],
      ],
    },
    { t: 'p', text: 'Summer weddings in the north often move the main functions to the evening, and many families pick a hill-station or beach venue. Put the timings and dress code clearly on the invitation so guests plan for the heat.' },

    { t: 'h2', id: 'season-end', text: 'November and December 2027' },
    { t: 'p', text: 'Weddings resume after Dev Uthani Ekadashi in November and continue until Kharmas starts in mid-December.' },
    {
      t: 'table',
      head: ['Month', 'Dates (weekday)'],
      rows: [
        ['November', '10 Wed, 11 Thu, 15 Mon, 16 Tue, 20 Sat, 21 Sun, 23 Tue, 24 Wed, 25 Thu, 26 Fri, 29 Mon'],
        ['December', '2 Thu, 7 Tue, 8 Wed, 9 Thu, 12 Sun, 13 Mon, 14 Tue'],
      ],
    },

    { t: 'h2', id: 'no-muhurat', text: 'When there is no muhurat in 2027' },
    {
      t: 'ul',
      items: [
        'Early January (until Makar Sankranti, 14 January): Kharmas, the sun in Dhanu.',
        'Mid-March to mid-April: Kharmas again, the sun in Meena.',
        'Mid-July to early November: Chaturmas, from Devshayani Ekadashi to Dev Uthani Ekadashi.',
        'From mid-December: Kharmas, running into January 2028.',
      ],
    },
    {
      t: 'p',
      text: 'Engagement, roka and sagai ceremonies are often held outside these windows too, but families follow different rules for them. Ask your pandit if you want the engagement in a no-muhurat month.',
    },

    { t: 'h2', id: 'invitation-timeline', text: 'Working back from your date: when to invite' },
    {
      t: 'table',
      head: ['Before the wedding', 'What to send'],
      rows: [
        ['3–4 months', 'Save the date to outstation and overseas guests'],
        ['8–10 weeks', 'First card to the family deity (pratham nimantran)'],
        ['6–8 weeks', 'Printed cards and personal visits to elders'],
        ['5–6 weeks', 'Digital invitation with an RSVP link for each function'],
        ['1–2 days', 'Reminder with the venue map'],
      ],
    },
    {
      t: 'p',
      text: 'So for a 15 May 2027 wedding, the save the date goes out in January and the WhatsApp invitation in early April. For a February 2027 date, send the save the date now.',
    },
    {
      t: 'sample',
      title: 'Save-the-date line (Hindi)',
      lang: 'hi',
      text: 'शुभ विवाह की तिथि तय हुई है।\nकृपया [दिनांक] की तारीख़ हमारे लिए सुरक्षित रखें।\nनिमंत्रण शीघ्र भेजा जाएगा।',
    },
    {
      t: 'sample',
      title: 'Save-the-date line (English)',
      text: 'Our wedding date is fixed!\nPlease save [date] for us in [city].\nFormal invitation to follow.',
    },
    { t: 'cta', text: 'Picked your muhurat? Make a save the date and the full invitation (card, video and RSVP website) from one form.', href: '/create?type=wedding', label: 'Make your wedding invitation' },
  ],
  faq: [
    ['How many vivah muhurat dates are there in 2027?', 'About 96, following the Drik Panchang calculation for New Delhi. May has the most (18), then June (16) and February (13). There are none from mid-July to early November.'],
    ['Is there any marriage muhurat in August, September or October 2027?', 'No. Those months fall in Chaturmas, which runs from Devshayani Ekadashi in July to Dev Uthani Ekadashi in November, so Hindu weddings usually aren’t held then.'],
    ['Which is the first wedding muhurat in 2027?', '15 January 2027, a Friday, the day after Makar Sankranti when Kharmas ends.'],
    ['Do muhurat dates change by city?', 'The list of dates is mostly the same across north India, but the exact lagna time and some dates change with the local panchang and family tradition. Always confirm with your pandit.'],
  ],
};
