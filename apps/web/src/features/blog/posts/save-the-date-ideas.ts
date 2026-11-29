import type { BlogPost } from '../types';

export const post: BlogPost = {
  slug: 'save-the-date-ideas',
  title: 'Save the Date Video Ideas for Indian Weddings',
  h1: 'Save the date ideas: videos, cards and messages for Indian weddings',
  description:
    'Save the date ideas for Indian weddings: video and card formats, what to include, when to send, sample messages, and countdown clips for WhatsApp Status.',
  excerpt:
    'A save the date tells guests to block the dates before the full invitation is ready. Here are video and card ideas that work on WhatsApp, what to put in them, when to send, and sample messages in English and Hindi.',
  published: '2026-11-29',
  updated: '2026-11-29',
  category: 'Planning',
  occasions: ['wedding', 'engagement'],
  keywords: ['save the date video', 'save the date ideas', 'save the date video ideas', 'save the date card', 'save the date message', 'save the date video maker', 'save the date indian wedding'],
  readMinutes: 6,
  body: [
    {
      t: 'p',
      text: 'A save the date is a short early announcement: the couple, the dates and the city, sent before the full invitation. It matters most when guests need to travel, book leave or plan around exams and festivals.',
    },
    { t: 'h2', id: 'when', text: 'When to send a save the date' },
    {
      t: 'table',
      head: ['Wedding type', 'Send save the date', 'Then the invitation'],
      rows: [
        ['Destination or abroad', '6–9 months before', '8–10 weeks before'],
        ['Outstation guests, peak season', '3–6 months before', '6 weeks before'],
        ['Local wedding', 'Optional, 2–3 months before', '4–6 weeks before'],
      ],
    },
    { t: 'h2', id: 'include', text: 'What to include' },
    {
      t: 'ul',
      items: [
        'Both names, and a photo if you have one you love.',
        'The dates (or date range for a multi-day wedding) and the city.',
        '“Invitation to follow”, so nobody waits for details that are not ready.',
        'Optionally, a link to a page where guests can see the city and travel tips.',
      ],
    },
    { t: 'tip', text: 'Do not put venue timings on the save the date if they might change. Dates and city are enough.' },
    { t: 'h2', id: 'video-ideas', text: 'Save the date video ideas' },
    {
      t: 'ul',
      items: [
        'Photo story: four or five photos of the couple, ending on the date. Fifteen to thirty seconds is plenty.',
        'Countdown: “100 days to go” posted on WhatsApp Status, then again at 30 and 7 days.',
        'Destination teaser: the city’s skyline or the venue, then the names and dates.',
        'Family reveal: grandparents or siblings holding a board with the date.',
        'Keep it 9:16 vertical and under 16 MB so it plays cleanly on WhatsApp.',
      ],
    },
    { t: 'h2', id: 'card-ideas', text: 'Save the date card ideas' },
    {
      t: 'ul',
      items: [
        'A photo card with the date in large type — the simplest and most shared.',
        'A calendar-style card with the wedding dates circled.',
        'The same design family as your invitation, so the two feel connected.',
      ],
    },
    { t: 'h2', id: 'messages', text: 'Save the date messages' },
    {
      t: 'sample',
      title: 'English',
      text: 'Save the date! 💍\n[Name] & [Name] are getting married on [Dates] in [City].\nFormal invitation to follow — we can’t wait to celebrate with you.',
    },
    {
      t: 'sample',
      lang: 'hi',
      title: 'हिन्दी',
      text: 'तारीख़ याद रखिए! 💍\n[नाम] और [नाम] का शुभ विवाह [तारीख़] को [शहर] में है।\nनिमंत्रण जल्द भेजेंगे — आपके आने का इंतज़ार रहेगा।',
    },
    {
      t: 'cta',
      text: 'Make a photo card or video in your wedding’s design, and add free countdown clips for WhatsApp Status.',
      href: '/create?type=wedding',
      label: 'Make a save the date',
    },
    { t: 'h2', id: 'after', text: 'After the save the date' },
    {
      t: 'p',
      text: 'Follow with the full invitation once venues and timings are fixed — the card for elders, the video for WhatsApp, and a website so guests can reply for each function. Keep the same design so guests recognise it.',
    },
  ],
  faq: [
    ['How long should a save the date video be?', 'Fifteen to thirty seconds. It only needs the names, dates and city.'],
    ['Is a save the date necessary for an Indian wedding?', 'Not for a small local wedding. It helps when guests must travel, book leave or plan around peak season.'],
    ['Can I make a save the date for free?', 'Yes. On Noyta you can make a photo card or video free with a small Noyta mark, and countdown clips for WhatsApp Status are free.'],
  ],
};
