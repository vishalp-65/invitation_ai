import type { OccasionWithPage } from '@/features/occasions/routes';
import { post as birthday } from './posts/birthday-invitation-message';
import { post as grihaPravesh } from './posts/griha-pravesh-invitation-message';
import { post as rsvp } from './posts/indian-wedding-rsvp-guide';
import { post as hindiMatter } from './posts/shadi-card-matter-in-hindi';
import { post as wording } from './posts/wedding-invitation-wording';
import { post as video } from './posts/wedding-invitation-video-for-whatsapp';
import { post as timeline } from './posts/when-to-send-wedding-invitations';
import { post as marriageWhatsapp } from './posts/marriage-invitation-message-for-whatsapp';
import { post as roka } from './posts/roka-engagement-invitation-message';
import { post as naamkaran } from './posts/naamkaran-invitation-message';
import { post as godhBharai } from './posts/godh-bharai-baby-shower-invitation-message';
import { post as nikah } from './posts/nikah-walima-invitation-wording';
import { post as anniversary } from './posts/anniversary-party-invitation-message';
import { post as mundan } from './posts/mundan-invitation-card-matter';
import { post as puja } from './posts/satyanarayan-puja-invitation-message';
import { post as howTo } from './posts/how-to-make-an-invitation-online';
import { post as haldiMehndi } from './posts/haldi-mehndi-sangeet-invitation-message';
import { post as marathi } from './posts/marathi-lagna-patrika-matter';
import { post as formats } from './posts/card-vs-video-vs-website-invitation';
import { post as weddingWebsite } from './posts/wedding-website-guide';
import { post as shaadiDesigns } from './posts/shaadi-card-design-ideas';
import { post as cardDesigns } from './posts/invitation-card-design-ideas';
import { post as birthdayCardVideo } from './posts/birthday-invitation-card-and-video';
import { post as nyota } from './posts/nyota-meaning';
import { post as cardMatterEnglish } from './posts/wedding-card-matter-in-english';
import { post as eInviteWedding } from './posts/e-invitation-for-wedding';
import { post as saveTheDate } from './posts/save-the-date-ideas';
import { post as firstBirthday } from './posts/first-birthday-invitation-message';
import { post as retirement } from './posts/retirement-party-invitation-message';
import { post as shopOpening } from './posts/shop-opening-invitation-message';
import { post as nimantranPatra } from './posts/nimantran-patra-format';
import { post as muhurat2027 } from './posts/vivah-muhurat-2027';
import { post as gujaratiKankotri } from './posts/gujarati-kankotri-matter';
import { post as vsCanva } from './posts/noyta-vs-canva-wedding-invitation';
import { post as shaadiCard } from './posts/shaadi-ka-card-kaise-banaye';
import { post as shaadiNyota } from './posts/shaadi-ka-nyota-message';
import { post as janamdin } from './posts/janamdin-ka-nimantran-sandesh';
import { post as ecardTerms } from './posts/digital-invitation-vs-ecard-vs-evite';
import { post as bestMakers } from './posts/best-online-invitation-maker-india';
import { post as weddingAbroad } from './posts/indian-wedding-invitation-abroad';
import { post as partyWording } from './posts/party-invitation-wording';
import type { BlogPost } from './types';

export type { BlogPost, Block } from './types';

/** Every post, newest first (ties keep this order). Add a post: create it in ./posts and list it here. */
export const POSTS: BlogPost[] = [shaadiCard, shaadiNyota, janamdin, ecardTerms, bestMakers, weddingAbroad, partyWording, gujaratiKankotri, muhurat2027, vsCanva, eInviteWedding, cardMatterEnglish, saveTheDate, nimantranPatra, firstBirthday, retirement, shopOpening, nyota, formats, cardDesigns, shaadiDesigns, weddingWebsite, birthdayCardVideo, howTo, wording, hindiMatter, marriageWhatsapp, roka, naamkaran, godhBharai, nikah, anniversary, mundan, puja, haldiMehndi, marathi, video, rsvp, timeline, grihaPravesh, birthday].sort((a, b) =>
  b.published.localeCompare(a.published),
);

export const postBySlug = (slug: string) => POSTS.find((p) => p.slug === slug);

export const postHref = (p: Pick<BlogPost, 'slug'>) => `/blog/${p.slug}`;

/** Posts that support an occasion landing page. */
export const postsForOccasion = (type: OccasionWithPage) => POSTS.filter((p) => p.occasions.includes(type));

/** Up to `n` other posts, ranked by shared occasions, then same category. */
export function relatedPosts(post: BlogPost, n = 3): BlogPost[] {
  const score = (p: BlogPost) => p.occasions.filter((o) => post.occasions.includes(o)).length * 2 + (p.category === post.category ? 1 : 0);
  return POSTS.filter((p) => p.slug !== post.slug)
    .map((p) => [p, score(p)] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([p]) => p);
}

/** Readable date for India, e.g. "22 Nov 2026". */
export const formatPostDate = (iso: string) =>
  new Date(`${iso}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
