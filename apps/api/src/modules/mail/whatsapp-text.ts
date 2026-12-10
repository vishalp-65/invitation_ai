import { WHATSAPP_TEXT_MAX, type InvitationReportItem } from '@cardai/shared';

/**
 * WhatsApp versions of admin notifications. The message goes out as the single variable of an
 * approved template, and Meta rejects variables with line breaks, tabs or more than four spaces
 * in a row, so everything here ends up on one line. *bold* is WhatsApp's own markup.
 */

/** Light markdown (the email body format) to one line of WhatsApp text. */
export function markdownToWhatsApp(md: string, base: string): string {
  const abs = (url: string) => (url.startsWith('/') ? `${base}${url}` : url);
  return md
    .replace(/\r/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '') // images
    .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (_, label: string, url: string) => `${label.trim()}: ${abs(url.trim())}`) // buttons
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => `${label} (${abs(url)})`) // links
    .replace(/\*\*([^*]+)\*\*/g, '*$1*') // bold
    .replace(/^\s*#{1,6}\s+(.*)$/gm, '*$1*') // subheadings
    .replace(/^\s*>\s?/gm, '') // callouts
    .replace(/^\s*-{3,}\s*$/gm, '') // rules
    .replace(/^\s*[-*]\s+/gm, '• ') // bullets
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ');
}

/** One line, no runs of spaces, within the limit (cut at a word, with an ellipsis). */
export function flattenForTemplate(text: string, max = WHATSAPP_TEXT_MAX): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const at = cut.lastIndexOf(' ');
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).trim()}…`;
}

/** "Priya weds Arjun: 184 views, 64 coming, 36 yet to reply, 23 new wishes" for each invitation. */
export function reportLine(report: InvitationReportItem[], hi = false): string {
  return report
    .map((r) => {
      const waiting = Math.max(r.guests - (r.attending + r.declined + r.maybe), 0);
      return hi
        ? `*${r.title}*: ${r.periodViews} व्यू, ${r.attending} आ रहे हैं, ${waiting} का जवाब बाकी, ${r.newWishes} नई शुभकामनाएँ`
        : `*${r.title}*: ${r.periodViews} views, ${r.attending} coming, ${waiting} yet to reply, ${r.newWishes} new wishes`;
    })
    .join(' | ');
}

/** Totals across a host's invitations, for the {{views}} / {{coming}} / … variables. */
export function reportVars(report: InvitationReportItem[] | null | undefined) {
  if (!report?.length) return { views: null, coming: null, yetToReply: null, wishes: null };
  const sum = (f: (r: InvitationReportItem) => number) => report.reduce((a, r) => a + f(r), 0);
  return {
    views: sum((r) => r.periodViews),
    coming: sum((r) => r.attending),
    yetToReply: sum((r) => Math.max(r.guests - (r.attending + r.declined + r.maybe), 0)),
    wishes: sum((r) => r.newWishes),
  };
}
