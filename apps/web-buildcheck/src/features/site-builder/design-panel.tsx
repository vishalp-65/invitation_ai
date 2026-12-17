'use client';

import {
  applyDesign,
  DESIGN_TIER,
  designsFor,
  visibleDesigns,
  OPENING_TIER,
  SITE_OPENINGS,
  tierAtLeast,
  type SiteDoc,
  type SiteTier,
} from '@cardai/shared';
import { Input } from '@/components/ui/field';
import { useDesignVisibility } from '@/lib/offers';
import type { EditorCtx } from './section-editor';
import { PanelGroup } from './panel-group';
import { TierChip } from './tier-chip';
import { OPTION_LABEL } from './option-labels';
import { DesignThumb } from './design-thumb';
import { MusicPicker } from './music-picker';

/** Design tab: pick the look, the opening and the music. */
export function DesignPanel({
  doc,
  tier,
  setDoc,
  eventType = 'wedding',
  community,
  cardDesign,
  ctx,
}: {
  doc: SiteDoc;
  tier: SiteTier;
  setDoc: (fn: (d: SiteDoc) => void) => void;
  eventType?: string;
  community?: string | null;
  /** The card's design family: its matching website/video pack is listed first. */
  cardDesign?: string | null;
  ctx?: EditorCtx;
}) {
  const visibility = useDesignVisibility();
  const designs = visibleDesigns(
    designsFor(eventType, community, cardDesign),
    visibility,
    'picker',
  ).concat(
    designsFor(eventType, community, cardDesign).filter(
      (d) => d.id === doc.design && visibility.hiddenDesigns.includes(d.id),
    ),
  );
  return (
    <div className="flex flex-col gap-7">
      <PanelGroup
        title="Website design"
        hint="Animated premium designs made for your invitation website (separate from your card design). Your names, dates and venues fill in by themselves; designs for your tradition come first."
      >
        <div className="grid grid-cols-3 gap-2">
          {designs.map((d) => (
            <DesignThumb
              key={d.id}
              id={d.id}
              selected={doc.design === d.id}
              locked={!tierAtLeast(tier, DESIGN_TIER[d.id])}
              onClick={() => setDoc((x) => void Object.assign(x, applyDesign(x, d.id)))}
            />
          ))}
        </div>
      </PanelGroup>

      <PanelGroup
        title="Opening"
        hint="What guests see first: tap to open. Classic (wax seal, palace doors, envelope, scroll, curtain, petals, lanterns) or playful (a phone message, a boarding pass, a spinning newspaper, a vinyl record, an arcade start screen…). The tap also starts your music."
      >
        <div className="flex flex-wrap gap-2">
          {SITE_OPENINGS.map((o) => (
            <TierChip
              key={o}
              need={OPENING_TIER[o]}
              tier={tier}
              selected={doc.opening.kind === o}
              onClick={() => setDoc((d) => void (d.opening.kind = o))}
            >
              {OPTION_LABEL[o]}
            </TierChip>
          ))}
        </div>
        <Input
          maxLength={40}
          placeholder="Button text, e.g. Open invitation"
          value={doc.opening.label ?? ''}
          onChange={(e) => setDoc((d) => void (d.opening.label = e.target.value || undefined))}
        />
      </PanelGroup>

      <MusicPicker doc={doc} setDoc={setDoc} ctx={ctx} />
    </div>
  );
}
