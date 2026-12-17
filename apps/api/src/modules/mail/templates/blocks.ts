import { BRAND } from '@cardai/shared';

/**
 * Tiny email builder. Every block renders to both HTML (table layout + inline styles, which is what
 * Gmail / Outlook / Apple Mail reliably support) and plain text, so each template is written once.
 *
 * Look follows the website: black header with the uppercase wordmark, white body and black buttons,
 * mono uppercase kickers, 4px radius, rani pink for links only. Clients that honour
 * `prefers-color-scheme` (Apple Mail, iOS, Outlook.com) get a dark variant via the `m-*` classes.
 *
 * `kit(locale)` returns the builders for one language. Hindi drops letter-spacing, uppercase and
 * the mono face from labels, because tracking breaks Devanagari conjuncts.
 */

export type MailLocale = 'en' | 'hi';

export interface Block {
  html: string;
  text: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const T = {
  page: '#f0f0f0',
  card: '#ffffff',
  ink: '#0a0a0a',
  muted: '#5c5c5c',
  faint: '#666666',
  line: '#e2e2e2',
  soft: '#f7f7f7',
  head: '#000000',
  headInk: '#ffffff',
  accent: '#c2186f',
} as const;

const SANS = `'Instrument Sans','Noto Sans Devanagari',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,'Nirmala UI','Mangal',sans-serif`;
const MONO = `'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;
const GRADIENT = 'linear-gradient(90deg,#f27ab4,#ffb9d5,#f6cf74,#f5a24b)';

/** HTML-escape anything that is not a constant. Every builder escapes its inputs. */
export function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Only http(s) and mailto links survive; anything else becomes "#" (no javascript: URLs). */
function safeUrl(url: string): string {
  return /^(https?:|mailto:)/i.test(url) ? esc(url) : '#';
}

/** Accent colours for notification types (kicker dot, callout bar, stat highlights). */
export const TONES = {
  accent: T.accent,
  info: '#3c64c8',
  good: '#2c8a57',
  warn: '#b07415',
  bad: '#c23b33',
} as const;
export type Tone = keyof typeof TONES;

/** The same tones for dark mail: the light ones are too dim on black. */
const DARK_TONES: Record<Tone, string> = { accent: '#f27ab4', info: '#8fb0ff', good: '#5fcf95', warn: '#e5a94f', bad: '#ff8a80' };
const TONE_CSS = (Object.keys(DARK_TONES) as Tone[])
  .map((t) => `    .m-bar-${t} { border-left-color:${DARK_TONES[t]} !important; }\n    .m-tone-${t} { color:${DARK_TONES[t]} !important; }`)
  .join('\n');

/**
 * Inline formatting for admin-written copy, applied AFTER escaping so nothing the admin types can
 * inject HTML: **bold** and [text](url). Relative links are resolved against the site.
 */
function inlineHtml(text: string, resolve: (url: string) => string): string {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => {
      const href = resolve(url.replace(/&amp;/g, '&'));
      return `<a href="${safeUrl(href)}" class="m-accent" style="color:${T.accent};text-decoration:underline">${label}</a>`;
    })
    .replace(/\n/g, '<br>');
}

function inlineText(text: string, resolve: (url: string) => string): string {
  return text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => `${label} (${resolve(url)})`);
}

const row = (inner: string, pad = '0 0 18px') => `<tr><td style="padding:${pad}">${inner}</td></tr>`;

const FOOTER = {
  en: {
    reason: `You are receiving this service email about your ${BRAND.name} account.`,
    unsubscribe: 'Unsubscribe',
    fromOffers: 'from offer emails.',
    unsubText: 'Unsubscribe from offer emails',
    unsubscribeUpdates: 'Unsubscribe',
    fromUpdates: 'from product updates and reports.',
    unsubUpdatesText: 'Unsubscribe from product updates',
  },
  hi: {
    reason: `यह ईमेल आपके ${BRAND.name} खाते से जुड़ी सेवा सूचना है।`,
    unsubscribe: 'ऑफ़र ईमेल बंद करें',
    fromOffers: '',
    unsubText: 'ऑफ़र ईमेल बंद करें',
    unsubscribeUpdates: 'अपडेट और रिपोर्ट ईमेल बंद करें',
    fromUpdates: '',
    unsubUpdatesText: 'अपडेट ईमेल बंद करें',
  },
} as const;

export interface LayoutOptions {
  subject: string;
  /** Inbox preview line (hidden in the body). */
  preheader: string;
  blocks: Block[];
  appUrl: string;
  /** Marketing mail only: shown in the footer and as the List-Unsubscribe target. */
  unsubscribeUrl?: string;
  /** Why the recipient got this, shown in the footer. */
  reason?: string;
  /** Which list the unsubscribe link leaves (changes the footer wording). Default offers. */
  unsubscribeList?: 'offers' | 'updates';
}

export function kit(locale: MailLocale = 'en') {
  const hi = locale === 'hi';
  /** Small label style: mono + tracked caps in English, plain sans in Hindi. */
  const label = (size: number, track: string) =>
    hi ? `font-family:${SANS};font-size:${size + 1}px` : `font-family:${MONO};font-size:${size}px;letter-spacing:${track};text-transform:uppercase`;

  const kicker = (text: string, tone?: Tone): Block => ({
    html: row(
      `<div class="m-faint" style="${label(11, '.14em')};color:${T.faint}">${tone ? `<span style="display:inline-block;width:7px;height:7px;border-radius:7px;background:${TONES[tone]};margin-right:8px;vertical-align:1px"></span>` : ''}${esc(text)}</div>`,
      '0 0 10px',
    ),
    text: `${hi ? text : text.toUpperCase()}\n`,
  });

  const heading = (text: string): Block => ({
    html: row(
      `<h1 class="m-ink" style="margin:0;font-family:${SANS};font-size:28px;line-height:${hi ? 1.35 : 1.15};font-weight:400;letter-spacing:${hi ? '0' : '-.025em'};color:${T.ink}">${esc(text)}</h1>`,
      '0 0 18px',
    ),
    text: `${text}\n${'='.repeat(Math.min(text.length, 60))}\n`,
  });

  const para = (text: string, opts: { muted?: boolean; small?: boolean; inline?: (url: string) => string } = {}): Block => ({
    html: row(
      `<p class="${opts.muted ? 'm-muted' : 'm-ink'}" style="margin:0;font-family:${SANS};font-size:${opts.small ? 13 : 15}px;line-height:${hi ? 1.75 : 1.6};color:${opts.muted ? T.muted : T.ink}">${opts.inline ? inlineHtml(text, opts.inline) : esc(text).replace(/\n/g, '<br>')}</p>`,
    ),
    text: `${opts.inline ? inlineText(text, opts.inline) : text}\n`,
  });

  const greeting = (name?: string | null): Block => {
    const first = name?.trim().split(/\s+/)[0];
    return para(hi ? (first ? `नमस्ते ${first},` : 'नमस्ते,') : first ? `Hi ${first},` : 'Hi there,');
  };

  const list = (items: string[], opts: { ordered?: boolean; inline?: (url: string) => string } = {}): Block => ({
    html: row(
      `<table role="presentation" cellpadding="0" cellspacing="0" width="100%">${items
        .map(
          (i, n) =>
            `<tr><td valign="top" class="m-accent" style="width:${opts.ordered ? 24 : 18}px;font-family:${MONO};font-size:13px;line-height:1.6;color:${T.accent}">${opts.ordered ? `${n + 1}.` : '&#8212;'}</td><td class="m-ink" style="font-family:${SANS};font-size:15px;line-height:1.6;color:${T.ink};padding-bottom:6px">${opts.inline ? inlineHtml(i, opts.inline) : esc(i)}</td></tr>`,
        )
        .join('')}</table>`,
    ),
    text: items.map((i, n) => `${opts.ordered ? `${n + 1}.` : '-'} ${opts.inline ? inlineText(i, opts.inline) : i}`).join('\n') + '\n',
  });

  const subheading = (text: string): Block => ({
    html: row(
      `<h2 class="m-ink" style="margin:0;font-family:${SANS};font-size:18px;line-height:1.35;font-weight:600;letter-spacing:${hi ? '0' : '-.01em'};color:${T.ink}">${esc(text)}</h2>`,
      '8px 0 12px',
    ),
    text: `\n${text}\n${'-'.repeat(Math.min(text.length, 60))}\n`,
  });

  /** Full-width picture (https only). Width/height attributes keep Outlook from blowing it up. */
  const image = (src: string, alt = '', href?: string): Block => {
    const img = `<img src="${safeUrl(src)}" alt="${esc(alt)}" width="488" style="display:block;width:100%;max-width:488px;height:auto;border:0;border-radius:4px">`;
    return {
      html: row(href ? `<a href="${safeUrl(href)}">${img}</a>` : img, '0 0 22px'),
      text: alt ? `[${alt}]\n` : '',
    };
  };

  /** Soft panel with a coloured bar: notices, "what happened / what we did", tips. */
  const callout = (text: string, opts: { title?: string; tone?: Tone; inline?: (url: string) => string } = {}): Block => {
    const c = TONES[opts.tone ?? 'accent'];
    return {
      html: row(
        `<table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td class="m-soft m-bar-${opts.tone ?? 'accent'}" style="background:${T.soft};border-left:3px solid ${c};border-radius:0 4px 4px 0;padding:14px 16px">
${opts.title ? `<div class="m-ink" style="font-family:${SANS};font-size:14px;font-weight:600;color:${T.ink};padding-bottom:4px">${esc(opts.title)}</div>` : ''}
<div class="m-ink" style="font-family:${SANS};font-size:14px;line-height:1.65;color:${T.ink}">${opts.inline ? inlineHtml(text, opts.inline) : esc(text).replace(/\n/g, '<br>')}</div>
</td></tr></table>`,
        '2px 0 20px',
      ),
      text: `${opts.title ? `${opts.title}\n` : ''}> ${(opts.inline ? inlineText(text, opts.inline) : text).replace(/\n/g, '\n> ')}\n`,
    };
  };

  /** Big numbers, two per row so they stay readable on phones. */
  const stats = (items: Array<{ label: string; value: string; hint?: string; tone?: Tone }>): Block => {
    const cell = (i?: (typeof items)[number]) =>
      i
        ? `<td width="48%" valign="top" class="m-soft" style="background:${T.soft};border:1px solid ${T.line};border-radius:4px;padding:14px 16px">
<div class="m-faint" style="${label(10, '.12em')};color:${T.faint}">${esc(i.label)}</div>
<div class="${i.tone ? `m-tone-${i.tone}` : 'm-ink'}" style="font-family:${SANS};font-size:26px;line-height:1.2;font-weight:600;color:${i.tone ? TONES[i.tone] : T.ink};padding-top:6px">${esc(i.value)}</div>
${i.hint ? `<div class="m-muted" style="font-family:${SANS};font-size:12px;line-height:1.4;color:${T.muted};padding-top:2px">${esc(i.hint)}</div>` : ''}
</td>`
        : '<td width="48%"></td>';
    const rows: string[] = [];
    for (let n = 0; n < items.length; n += 2) {
      rows.push(`<tr>${cell(items[n])}<td width="4%" style="font-size:0;line-height:0">&nbsp;</td>${cell(items[n + 1])}</tr>${n + 2 < items.length ? '<tr><td colspan="3" height="10" style="font-size:0;line-height:0">&nbsp;</td></tr>' : ''}`);
    }
    return {
      html: row(`<table role="presentation" cellpadding="0" cellspacing="0" width="100%">${rows.join('')}</table>`, '4px 0 20px'),
      text: items.map((i) => `${i.label}: ${i.value}${i.hint ? ` (${i.hint})` : ''}`).join('\n') + '\n',
    };
  };

  /** Thin progress bar, e.g. "18 of 40 guests opened". */
  const progress = (part: number, whole: number, caption: string, tone: Tone = 'good'): Block => {
    const pct = whole > 0 ? Math.max(0, Math.min(100, Math.round((part / whole) * 100))) : 0;
    return {
      html: row(
        `<div class="m-muted" style="font-family:${SANS};font-size:13px;color:${T.muted};padding-bottom:6px">${esc(caption)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
${pct > 0 ? `<td width="${pct}%" style="height:6px;line-height:6px;font-size:0;background:${TONES[tone]};border-radius:${pct < 100 ? '3px 0 0 3px' : '3px'}">&nbsp;</td>` : ''}
${pct < 100 ? `<td class="m-track" style="height:6px;line-height:6px;font-size:0;background:${T.line};border-radius:${pct > 0 ? '0 3px 3px 0' : '3px'}">&nbsp;</td>` : ''}
</tr></table>`,
        '0 0 18px',
      ),
      text: `${caption} (${pct}%)\n`,
    };
  };

  const button = (text: string, url: string): Block => ({
    html: row(
      `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td class="m-btn" style="background:${T.ink};border-radius:4px">
<a href="${safeUrl(url)}" class="m-btn-ink" style="display:inline-block;padding:13px 22px;font-family:${SANS};font-size:14px;font-weight:600;letter-spacing:.01em;color:${T.headInk};text-decoration:none">${esc(text)} &rarr;</a>
</td></tr></table>`,
      '6px 0 24px',
    ),
    text: `${text}: ${url}\n`,
  });

  /** Large mono code (OTP or coupon). `caption` sits above it in the kicker style. Longer coupons are set smaller so they fit a phone. */
  const codeBox = (code: string, caption?: string): Block => {
    const [size, track] = code.length <= 8 ? [34, '.3em'] : code.length <= 12 ? [26, '.18em'] : [20, '.08em'];
    return {
      html: row(
        `<table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td align="center" class="m-soft" style="background:${T.soft};border:1px solid ${T.line};border-radius:4px;padding:22px 12px">
${caption ? `<div class="m-faint" style="${label(11, '.14em')};color:${T.faint};padding-bottom:10px">${esc(caption)}</div>` : ''}
<div class="m-ink" style="font-family:${MONO};font-size:${size}px;line-height:1.1;letter-spacing:${track};font-weight:600;color:${T.ink};padding-left:${track};word-break:break-all">${esc(code)}</div>
</td></tr></table>`,
        '4px 0 22px',
      ),
      text: `${caption ? `${caption}: ` : ''}${code}\n`,
    };
  };

  /** Label / value table, e.g. a receipt. `strong` rows are drawn as the total. */
  const details = (rows: Array<{ label: string; value: string; strong?: boolean }>): Block => ({
    html: row(
      `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-top:1px solid ${T.line}" class="m-line">${rows
        .map(
          (r) =>
            `<tr><td class="m-muted m-line" style="padding:11px 0;border-bottom:1px solid ${T.line};${label(11, '.1em')};color:${T.muted}">${esc(r.label)}</td><td align="right" class="m-ink m-line" style="padding:11px 0;border-bottom:1px solid ${T.line};font-family:${SANS};font-size:${r.strong ? 17 : 14}px;font-weight:${r.strong ? 600 : 400};color:${T.ink}">${esc(r.value)}</td></tr>`,
        )
        .join('')}</table>`,
      '4px 0 22px',
    ),
    text: rows.map((r) => `${r.label}: ${r.value}`).join('\n') + '\n',
  });

  /** Bordered aside, for security warnings and review notes. */
  const notice = (text: string, title?: string): Block => ({
    html: row(
      `<table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td class="m-bar-accent" style="border-left:2px solid ${T.accent};padding:4px 0 4px 14px">
${title ? `<div class="m-ink" style="font-family:${SANS};font-size:14px;font-weight:600;color:${T.ink};padding-bottom:4px">${esc(title)}</div>` : ''}
<div class="m-muted" style="font-family:${SANS};font-size:14px;line-height:1.6;color:${T.muted}">${esc(text).replace(/\n/g, '<br>')}</div>
</td></tr></table>`,
    ),
    text: `${title ? `${title}\n` : ''}${text}\n`,
  });

  const divider = (): Block => ({
    html: row(`<div class="m-track" style="height:1px;line-height:1px;font-size:0;background:${T.line}">&nbsp;</div>`, '6px 0 22px'),
    text: '---\n',
  });

  /**
   * Admin-written copy (light markdown, all escaped). Blank lines split blocks; a block is:
   * `## ` subheading · `- ` list · `1. ` numbered list · `> ` callout (`> **Title**` first line
   * becomes its title) · `---` divider · `![alt](https://img)` image · `[[Label|/path]]` button ·
   * anything else a paragraph with **bold** and [links](/path).
   */
  const richText = (body: string, resolve: (url: string) => string = (u) => u, tone: Tone = 'accent'): Block[] => {
    const out: Block[] = [];
    const chunks = body
      .replace(/\r\n/g, '\n')
      .split(/\n\s*\n/)
      .map((chunk) => chunk.trim())
      .filter(Boolean);
    for (const chunk of chunks) {
      const lines = chunk.split('\n');
      // A heading line can lead a chunk: "## Title\nbody" renders as both.
      if (/^#{1,3}\s+/.test(lines[0]!)) {
        out.push(subheading(lines[0]!.replace(/^#{1,3}\s+/, '')));
        lines.shift();
        if (!lines.length) continue;
      }
      const rest = lines.join('\n');
      let m: RegExpMatchArray | null;
      if (/^(-{3,}|\*{3,})$/.test(rest)) out.push(divider());
      else if ((m = rest.match(/^!\[([^\]]*)\]\((https:\/\/[^)\s]+)\)$/))) out.push(image(m[2]!, m[1]));
      else if ((m = rest.match(/^\[\[([^|\]]+)\|([^\]]+)\]\]$/))) out.push(button(m[1]!.trim(), resolve(m[2]!.trim())));
      else if (lines.every((l) => /^\s*>\s?/.test(l))) {
        const inner = lines.map((l) => l.replace(/^\s*>\s?/, ''));
        const t = inner[0]!.match(/^\*\*(.+)\*\*$/);
        out.push(callout((t ? inner.slice(1) : inner).join('\n'), { title: t?.[1], tone, inline: resolve }));
      } else if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) out.push(list(lines.map((l) => l.replace(/^\s*[-*•]\s+/, '')), { inline: resolve }));
      else if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) out.push(list(lines.map((l) => l.replace(/^\s*\d+[.)]\s+/, '')), { ordered: true, inline: resolve }));
      else out.push(para(rest, { inline: resolve }));
    }
    return out;
  };

  const layout = (o: LayoutOptions): RenderedEmail => {
    const f = FOOTER[locale];
    const body = o.blocks.map((b) => b.html).join('\n');
    const year = new Date().getFullYear();
    const reason = o.reason ?? f.reason;
    const updates = o.unsubscribeList === 'updates';
    const unsub = o.unsubscribeUrl
      ? ` <a href="${safeUrl(o.unsubscribeUrl)}" class="m-faint" style="color:${T.faint};text-decoration:underline">${updates ? f.unsubscribeUpdates : f.unsubscribe}</a> ${updates ? f.fromUpdates : f.fromOffers}`
      : '';
    // Pads the preheader so clients don't pull body text into the inbox preview.
    const spacer = '&#847;&zwnj;&nbsp;'.repeat(60);

    const html = `<!doctype html>
<html lang="${locale}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(o.subject)}</title>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  body { margin:0; padding:0; -webkit-text-size-adjust:100%; }
  a { color:${T.accent}; }
  @media (max-width:600px) { .m-pad { padding:28px 22px !important; } .m-hpad { padding:18px 22px !important; } }
  @media (prefers-color-scheme: dark) {
    .m-page { background:#000000 !important; }
    .m-card { background:#0a0a0a !important; border-color:#242424 !important; }
    .m-ink { color:#fafafa !important; }
    .m-muted { color:#a3a3a3 !important; }
    .m-faint { color:#8a8a8a !important; }
    .m-soft { background:#161616 !important; border-color:#242424 !important; }
    .m-line { border-color:#242424 !important; }
    .m-track { background:#242424 !important; }
${TONE_CSS}
    .m-accent { color:#f27ab4 !important; }
    .m-btn { background:#ffffff !important; }
    .m-btn-ink { color:#000000 !important; }
  }
</style>
</head>
<body class="m-page" style="margin:0;padding:0;background:${T.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(o.preheader)}${spacer}</div>
<table role="presentation" class="m-page" width="100%" cellpadding="0" cellspacing="0" style="background:${T.page}">
<tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px">
<tr><td class="m-hpad" style="background:${T.head};border-radius:4px 4px 0 0;padding:20px 36px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td><a href="${safeUrl(o.appUrl)}" style="font-family:${SANS};font-size:15px;font-weight:500;letter-spacing:.22em;text-transform:uppercase;color:${T.headInk};text-decoration:none">${esc(BRAND.name)}</a></td>
    <td align="right" style="font-family:${MONO};font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#8d8a84">${esc(BRAND.domain)}</td>
  </tr></table>
</td></tr>
<tr><td style="height:2px;line-height:2px;font-size:0;background:${T.accent};background-image:${GRADIENT}">&nbsp;</td></tr>
<tr><td class="m-card m-pad" style="background:${T.card};border:1px solid ${T.line};border-top:0;border-radius:0 0 4px 4px;padding:40px 36px 22px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${body}
</table>
</td></tr>
<tr><td style="padding:22px 8px 0">
  <p class="m-faint" style="margin:0 0 6px;font-family:${SANS};font-size:12px;line-height:1.6;color:${T.faint}">${esc(reason)}${unsub}</p>
  <p class="m-faint" style="margin:0;font-family:${MONO};font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:${T.faint}">&copy; ${year} ${esc(BRAND.name)} &middot; <a href="mailto:${esc(BRAND.supportEmail)}" class="m-faint" style="color:${T.faint}">${esc(BRAND.supportEmail)}</a></p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

    const text = [
      BRAND.name.toUpperCase(),
      '',
      o.blocks.map((b) => b.text).join('\n'),
      '--',
      reason,
      o.unsubscribeUrl ? `${updates ? f.unsubUpdatesText : f.unsubText}: ${o.unsubscribeUrl}` : '',
      `${BRAND.name} · ${BRAND.supportEmail}`,
    ]
      .join('\n')
      .trim();

    return { subject: o.subject, html, text };
  };

  return { kicker, heading, subheading, para, greeting, list, button, codeBox, details, notice, callout, image, stats, progress, divider, richText, layout };
}

export type Kit = ReturnType<typeof kit>;
