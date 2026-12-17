'use client';

import { useL } from '@/lib/use-l';
import {
  bindingChoices,
  DESIGN_W,
  displayText,
  getLanguage,
  type DesignElement,
} from '@cardai/shared';
import { useMemo } from 'react';
import { Section } from './controls';
import { currentPage, newId, useEditor } from './store';
import { TextBlocks } from './scratch-panels';
import type { PanelProps } from './panel-props';
import { openCanvasHeight, place } from './place';

export function TextPanel({ event, data, close }: PanelProps) {
  const L = useL();
  const lang = getLanguage(event.language);
  const latin = lang.script === 'Latn';
  const page = useEditor((s) => currentPage(s));
  const ink = useMemo(
    () => page?.elements.find((e) => e.type === 'text')?.color ?? '#1E2250',
    [page],
  );
  const add = (text: string, font: string, size: number, extra: Record<string, unknown> = {}) => {
    const w = 820;
    place({
      id: newId('t'),
      type: 'text',
      x: (DESIGN_W - w) / 2,
      y: openCanvasHeight() / 2 - size,
      w,
      h: size * 1.3,
      rot: 0,
      opacity: 1,
      text,
      font,
      size,
      weight: 400,
      italic: false,
      color: ink,
      align: 'center',
      lh: 1.2,
      ls: 0,
      upper: false,
      effect: 'none',
      fit: false,
      ...extra,
    } as DesignElement);
    close();
  };
  const presets: Array<{ label: string; run: () => void; style: React.CSSProperties }> = [
    {
      label: latin ? 'Add a heading' : 'शीर्षक जोड़ें',
      run: () =>
        add(
          latin ? 'Add a heading' : 'शीर्षक',
          latin ? 'Playfair Display' : lang.fonts.display,
          96,
          { weight: 700 },
        ),
      style: { fontFamily: 'var(--font-tiro)', fontSize: 26, fontWeight: 700 },
    },
    {
      label: latin ? 'Add a subheading' : 'उपशीर्षक जोड़ें',
      run: () =>
        add(
          latin ? 'Add a subheading' : 'उपशीर्षक',
          latin ? 'Cormorant Garamond' : lang.fonts.display,
          56,
        ),
      style: { fontSize: 20, fontWeight: 600 },
    },
    {
      label: latin ? 'Add body text' : 'वाक्य जोड़ें',
      run: () => add(latin ? 'Add a little text' : 'यहाँ लिखें', latin ? 'Lora' : lang.fonts.body, 34),
      style: { fontSize: 16 },
    },
    ...(latin
      ? [
          {
            label: 'Add calligraphy',
            run: () => add('Calligraphy', 'Great Vibes', 120, { effect: 'gold' }),
            style: { fontSize: 24, fontStyle: 'italic' } as React.CSSProperties,
          },
        ]
      : []),
  ];
  /** "Main function: date" / "Function 2: venue" → translated pattern + translated field. */
  const bindLabel = (label: string) => {
    const m = label.match(/^(?:Main function|Function (\d+)): (.+)$/);
    if (!m) return L(label);
    const en = m[2]!.charAt(0).toUpperCase() + m[2]!.slice(1);
    const tr = L(en);
    const field = tr === en ? m[2]! : tr;
    return m[1]
      ? L('Function {n}: {field}', { n: m[1], field })
      : L('Main function: {field}', { field });
  };
  const linked = bindingChoices(event.functions.length).filter(
    (b) => data && displayText({ text: '', bind: b.bind }, data),
  );
  return (
    <div className="flex flex-col gap-2 p-4">
      {presets.map((p) => (
        <button
          key={L(p.label)}
          type="button"
          onClick={p.run}
          className="h-14 rounded-lg border border-ink/10 bg-ink/[0.02] px-4 text-left hover:border-ink/40"
          style={p.style}
        >
          {L(p.label)}
        </button>
      ))}
      <div className="mt-2">
        <TextBlocks data={data} language={event.language} ink={ink} close={close} />
      </div>
      <Section title={L('Add an event detail')}>
        <p className="-mt-1 text-sm text-ink-soft">
          {L('Stays up to date when you change the detail anywhere.')}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {linked.slice(0, 18).map((b) => (
            <button
              key={b.bind}
              type="button"
              className="rounded-lg border border-ink/10 bg-ink/[0.02] px-3 py-1.5 text-sm hover:border-ink/40 touch:py-2.5"
              onClick={() =>
                add(
                  displayText({ text: '', bind: b.bind }, data),
                  latin ? 'Cormorant Garamond' : lang.fonts.body,
                  40,
                  { bind: b.bind },
                )
              }
            >
              {bindLabel(b.label)}
            </button>
          ))}
        </div>
      </Section>
    </div>
  );
}
