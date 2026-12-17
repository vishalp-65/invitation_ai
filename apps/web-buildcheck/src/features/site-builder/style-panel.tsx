'use client';

import {
  ATTIRES,
  CHARACTER_TIER,
  COUPLE_STYLES,
  SITE_CHARACTERS,
  SITE_ORNAMENTS,
  type SiteDoc,
  type SiteTier,
} from '@cardai/shared';
import { Button } from '@/components/ui/button';
import { Chip, Field, Select } from '@/components/ui/field';
import { ColorButton } from '@/components/design-controls/color-picker';
import { PanelGroup } from './panel-group';
import { TierChip } from './tier-chip';
import { OPTION_LABEL } from './option-labels';

/** Style tab: video style, character, colours, decoration and motion. */
export function StylePanel({
  doc,
  tier,
  setDoc,
  palette,
}: {
  doc: SiteDoc;
  tier: SiteTier;
  setDoc: (fn: (d: SiteDoc) => void) => void;
  palette: { primary: string; accent: string; background: string };
}) {
  const color = (key: 'primary' | 'accent' | 'background', label: string) => (
    <ColorButton label={label} value={doc.look[key] ?? palette[key]} onChange={(c) => setDoc((d) => void (d.look[key] = c.toUpperCase()))} docColors={[palette.primary, palette.accent, palette.background]} />
  );
  return (
    <div className="flex flex-col gap-7">
      <PanelGroup
        title="Video invite style"
        hint="Used by “Cinematic video” in Share. Same design, music and words as this website."
      >
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['cinematic', 'Cinematic film (30–50 s)'],
              ['teaser', 'Save-the-date reel (15 s)'],
              ['storybook', 'Storybook page turns'],
            ] as const
          ).map(([v, label]) => (
            <Chip
              key={v}
              selected={(doc.video?.style ?? 'cinematic') === v}
              onClick={() => setDoc((d) => void (d.video = { style: v }))}
            >
              {label}
            </Chip>
          ))}
        </div>
      </PanelGroup>

      <PanelGroup
        title="Character"
        hint="Hand-drawn and animated. Auto picks one for your occasion."
      >
        <div className="flex flex-wrap gap-2">
          {SITE_CHARACTERS.map((c) => (
            <TierChip
              key={c}
              need={CHARACTER_TIER[c]}
              tier={tier}
              selected={doc.character.kind === c}
              onClick={() => setDoc((d) => void (d.character.kind = c))}
            >
              {OPTION_LABEL[c]}
            </TierChip>
          ))}
        </div>
        {(doc.character.kind === 'couple' || doc.character.kind === 'auto') && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Attire">
              {(id) => (
                <Select
                  id={id}
                  value={doc.character.attire}
                  onChange={(e) =>
                    setDoc(
                      (d) =>
                        void (d.character.attire = e.target
                          .value as SiteDoc['character']['attire']),
                    )
                  }
                >
                  {ATTIRES.map((a) => (
                    <option key={a} value={a}>
                      {OPTION_LABEL[a]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Drawing style">
              {(id) => (
                <Select
                  id={id}
                  value={doc.character.style}
                  onChange={(e) =>
                    setDoc(
                      (d) =>
                        void (d.character.style = e.target
                          .value as SiteDoc['character']['style']),
                    )
                  }
                >
                  {COUPLE_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {OPTION_LABEL[s]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
        )}
      </PanelGroup>

      <PanelGroup title="Colours" hint="Start from your card’s colours; change any.">
        <div className="flex flex-wrap gap-4">
          {color('primary', 'Main')}
          {color('accent', 'Accent')}
          {color('background', 'Background')}
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip
            selected={doc.look.dark}
            onClick={() => setDoc((d) => void (d.look.dark = !d.look.dark))}
          >
            Night look
          </Chip>
          <Button
            size="sm"
            variant="quiet"
            onClick={() =>
              setDoc((d) => {
                d.look.primary = undefined;
                d.look.accent = undefined;
                d.look.background = undefined;
              })
            }
          >
            Reset colours
          </Button>
        </div>
      </PanelGroup>

      <PanelGroup title="Decoration">
        <div className="flex flex-wrap gap-2">
          {SITE_ORNAMENTS.map((o) => (
            <Chip
              key={o}
              selected={doc.look.ornament === o}
              onClick={() => setDoc((d) => void (d.look.ornament = o))}
            >
              {OPTION_LABEL[o]}
            </Chip>
          ))}
        </div>
      </PanelGroup>

      <PanelGroup
        title="Motion"
        hint="Phones on slow data or with “reduce motion” on get a lighter version automatically."
      >
        <div className="flex flex-wrap gap-2">
          {(['full', 'subtle', 'off'] as const).map((l) => (
            <Chip
              key={l}
              selected={doc.motion.level === l}
              onClick={() => setDoc((d) => void (d.motion.level = l))}
            >
              {l === 'full' ? 'Full' : l === 'subtle' ? 'Subtle' : 'Still'}
            </Chip>
          ))}
          <Chip
            selected={doc.motion.petals}
            onClick={() => setDoc((d) => void (d.motion.petals = !d.motion.petals))}
          >
            Falling petals
          </Chip>
          <Chip
            selected={doc.motion.parallax}
            onClick={() => setDoc((d) => void (d.motion.parallax = !d.motion.parallax))}
          >
            Depth on scroll
          </Chip>
        </div>
      </PanelGroup>
    </div>
  );
}
