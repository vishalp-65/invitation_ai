import { BRAND } from '@cardai/shared';
import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = `${BRAND.name}: wedding and festival invitations as a card, video and RSVP website`;

/** Link preview for WhatsApp, X, Facebook and search: the site palette on deep peacock. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: '#07222F',
          color: '#F7F6F2',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <svg width="64" height="64" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="14" fill="#00628C" />
            <path d="M19 50V30c0-8 13-9 13-18 0 9 13 10 13 18v20" fill="none" stroke="#F5F8F9" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M32 30.5c4 4.4 5.8 7.6 5.8 10.4a5.8 5.8 0 0 1-11.6 0c0-2.8 1.8-6 5.8-10.4Z" fill="#F8C04E" />
          </svg>
          <span style={{ fontSize: 40, letterSpacing: -1 }}>{BRAND.name}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <span style={{ fontSize: 76, lineHeight: 1.05, letterSpacing: -2, maxWidth: 980 }}>
            Wedding & festival invitations, ready in 2 minutes.
          </span>
          <span style={{ fontSize: 30, color: 'rgba(247,246,242,0.6)' }}>
            Card · Video · RSVP website — in Hindi and 11 more Indian languages
          </span>
        </div>
        <span style={{ fontSize: 26, color: 'rgba(247,246,242,0.45)' }}>{BRAND.domain}</span>
      </div>
    ),
    size,
  );
}
