import { FREE_PLAN } from '@cardai/shared';
import type { OccasionWithPage } from '@/features/occasions/routes';

/** Copy the English maker pages share (./content.ts and ./content-more.ts). */

export const FREE_LINE = `A free account makes ${FREE_PLAN.images} image cards and ${FREE_PLAN.videos} video invitation (with ${FREE_PLAN.videoRedos} free redos), each with a small “Made with Noyta” mark, and a free invitation website that ${FREE_PLAN.siteVisitors} guests can open in full.`;

export const ALL_OCCASIONS: OccasionWithPage[] = ['wedding', 'engagement', 'birthday', 'griha-pravesh', 'puja', 'naming-ceremony', 'mundan', 'baby-shower', 'anniversary', 'nikah', 'reception', 'shop-opening'];

export const STEPS_GENERIC: Array<[string, string]> = [
  ['Pick the occasion', 'Wedding, engagement, birthday, griha pravesh, puja, naamkaran, anniversary, shop opening or your own.'],
  ['Add the details', 'Type or speak the names, date, time and venue. AI writes the wording in your language and script.'],
  ['Choose a design', 'Preview any design with your own names, free. The card, video and website all match.'],
  ['Download and share', 'Download the HD card or video, or send the website link on WhatsApp.'],
];
