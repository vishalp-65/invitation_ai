import type { SiteLocale } from '@/i18n/site';

/** Fixed labels on the maker landing template, in each site language. */
export const MAKER_UI: Record<SiteLocale, {
  home: string;
  hub: string;
  allDesigns: string;
  allDesignsShort: string;
  freeLine: string;
  designAlt: (name: string) => string;
  whatYouGet: string;
  howItWorks: string;
  designsToStart: string;
  guides: string;
  everyOccasion: string;
  questions: string;
  moreWays: string;
  ready: string;
  offer: string;
}> = {
  en: {
    home: 'Home',
    hub: 'Invitation maker',
    allDesigns: 'See all designs',
    allDesignsShort: 'All designs',
    freeLine: 'Free to make and share. No subscription, no app.',
    designAlt: (name) => `${name} invitation card design`,
    whatYouGet: 'What you get',
    howItWorks: 'How it works',
    designsToStart: 'Designs to start from',
    guides: 'Guides',
    everyOccasion: 'For every occasion',
    questions: 'Questions',
    moreWays: 'More ways to invite',
    ready: 'Ready in two minutes.',
    offer: 'Free to make and share; pay once per event for upgrades.',
  },
  hi: {
    home: 'होम',
    hub: 'निमंत्रण मेकर',
    allDesigns: 'सारे डिज़ाइन देखें',
    allDesignsShort: 'सारे डिज़ाइन',
    freeLine: 'बनाना और भेजना फ्री। न सब्सक्रिप्शन, न ऐप।',
    designAlt: (name) => `${name} निमंत्रण कार्ड डिज़ाइन`,
    whatYouGet: 'आपको क्या मिलता है',
    howItWorks: 'कैसे बनाएँ',
    designsToStart: 'इन डिज़ाइन से शुरू करें',
    guides: 'गाइड',
    everyOccasion: 'हर अवसर के लिए',
    questions: 'सवाल-जवाब',
    moreWays: 'निमंत्रण के और तरीके',
    ready: 'दो मिनट में तैयार।',
    offer: 'बनाना और भेजना फ्री; अपग्रेड के लिए हर अवसर पर एक बार भुगतान।',
  },
};
