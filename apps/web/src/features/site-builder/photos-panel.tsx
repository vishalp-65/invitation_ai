'use client';

import { getSiteDesign, type EventDto, type SiteDoc, type SiteSectionOf } from '@cardai/shared';
import { clsx } from 'clsx';
import { EventPhotos } from '@/features/event/event-photos';
import { PhotoBgForEvent } from '@/features/event/photo-bg-settings';
import { useEventMedia } from '@/features/event/use-event-props';
import { useL } from '@/lib/use-l';

type Frame = NonNullable<SiteSectionOf<'hero'>['photoFrame']>;
const FRAMES: Array<{ id: Frame | 'auto'; label: string; shape: string }> = [
  { id: 'auto', label: 'Design’s choice', shape: 'rounded-[6px]' },
  { id: 'arch', label: 'Arch', shape: 'rounded-t-full' },
  { id: 'circle', label: 'Circle', shape: 'rounded-full aspect-square !h-auto' },
  { id: 'rounded', label: 'Rounded', shape: 'rounded-[12px]' },
  { id: 'polaroid', label: 'Polaroid', shape: 'rounded-[2px] border-[5px] border-b-[14px] border-white' },
];

/**
 * Builder step 2, "Photos": everything about the host's pictures in one place — the photos
 * themselves (upload, edit, filters, AI styles), how the cover shows them, and the photo behind
 * the design. Each part says where it shows up.
 */
export function PhotosPanel({ event, doc, setDoc, onChange, onUpgrade }: { event: EventDto; doc: SiteDoc; setDoc: (fn: (d: SiteDoc) => void) => void; onChange: () => void; onUpgrade: () => void }) {
  const L = useL();
  const { data: media } = useEventMedia(event.id);
  const hero = doc.sections.find((s): s is SiteSectionOf<'hero'> => s.type === 'hero');
  const design = getSiteDesign(doc.design);
  const firstId = event.settings.photoAssetIds[0];
  const first = media?.find((m) => m.id === firstId);
  const thumb = first?.thumbUrl ?? first?.url;
  const setHero = (patch: Partial<SiteSectionOf<'hero'>>) =>
    setDoc((d) => {
      const h = d.sections.find((s) => s.type === 'hero');
      if (h) Object.assign(h, patch);
    });

  return (
    <>
      <EventPhotos event={event} onChange={onChange} onUpgrade={onUpgrade} />

      <section className="rounded-[12px] border border-ink/10 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold">{L('Cover photo')}</h3>
            <p className="mt-0.5 text-sm text-ink-soft">{L('The first photo, on the opening screen of your website.')}</p>
          </div>
          {hero && !design?.look && !design?.layout && (
            <input type="checkbox" role="switch" className="switch mt-1 shrink-0" aria-label={L('Show the cover photo')} checked={hero.showPhoto} disabled={!thumb} onChange={(e) => setHero({ showPhoto: e.target.checked })} />
          )}
        </div>
        {!thumb && firstId ? null : !thumb ? (
          <p className="mt-3 text-sm text-ink-soft">{L('Add a photo above and it appears here.')}</p>
        ) : design?.look ? (
          <p className="mt-3 text-sm text-ink-soft">{L('This design always frames your cover photo in its painted art.')}</p>
        ) : design?.layout ? (
          <p className="mt-3 text-sm text-ink-soft">{L('This design places your photos in its own spots. Change each one under Design → Customise.')}</p>
        ) : (
          hero?.showPhoto && (
            <div className="mt-3 grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={L('Frame')}>
              {FRAMES.map((f) => {
                const on = (hero.photoFrame ?? 'auto') === f.id;
                return (
                  <button key={f.id} type="button" role="radio" aria-checked={on} onClick={() => setHero({ photoFrame: f.id === 'auto' ? undefined : f.id })} className="flex flex-col items-center gap-1 rounded-[8px] border border-ink/10 p-1.5 text-[11px] leading-tight aria-checked:border-primary aria-checked:tint-primary">
                    <span className="grid h-14 w-full place-items-center">
                      {/* eslint-disable-next-line @next/next/no-img-element -- small stored thumbnail */}
                      <img src={thumb} alt="" loading="lazy" decoding="async" className={clsx('h-full w-[70%] object-cover', f.shape)} />
                    </span>
                    {L(f.label)}
                  </button>
                );
              })}
            </div>
          )
        )}
      </section>

      <PhotoBgForEvent event={event} onChange={onChange} />
    </>
  );
}
