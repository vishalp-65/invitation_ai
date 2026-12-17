'use client';

import { MAIL_VARIABLES } from '@cardai/shared';
import { clsx } from 'clsx';
import { Bold, Braces, Heading2, Image as ImageIcon, Link2, List, ListOrdered, Minus, MousePointerClick, Quote } from 'lucide-react';
import { useRef, useState } from 'react';

type Snippet = { label: string; icon: typeof Bold; wrap?: [string, string]; line?: string; block?: string };
const SNIPPETS: Snippet[] = [
  { label: 'Bold', icon: Bold, wrap: ['**', '**'] },
  { label: 'Link', icon: Link2, wrap: ['[', '](/templates)'] },
  { label: 'Sub-heading', icon: Heading2, line: '## ' },
  { label: 'Bullet list', icon: List, block: '- First point\n- Second point' },
  { label: 'Numbered list', icon: ListOrdered, block: '1. First step\n2. Second step' },
  { label: 'Callout box', icon: Quote, block: '> **Good to know**\n> Write the note here.' },
  { label: 'Divider', icon: Minus, block: '---' },
  { label: 'Image', icon: ImageIcon, block: '![Describe the image](https://)' },
  { label: 'Extra button', icon: MousePointerClick, block: '[[Button text|/templates]]' },
];

/** Markdown-style message body with formatting shortcuts and personalisation fields. */
export function BodyEditor({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [showVars, setShowVars] = useState(false);

  function insert(s: Snippet | { text: string }) {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const sel = value.slice(start, end);
    let text: string;
    let caret: number;
    if ('text' in s) {
      text = s.text;
      caret = start + text.length;
    } else if (s.wrap) {
      text = `${s.wrap[0]}${sel || s.label.toLowerCase()}${s.wrap[1]}`;
      caret = start + text.length;
    } else if (s.line) {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const next = value.slice(0, lineStart) + s.line + value.slice(lineStart);
      onChange(next);
      requestAnimationFrame(() => el?.setSelectionRange(start + s.line!.length, start + s.line!.length));
      return;
    } else {
      const before = value.slice(0, start).replace(/\s*$/, '');
      const pre = before ? '\n\n' : '';
      text = `${pre}${s.block}\n\n`;
      const next = before + text + value.slice(end).replace(/^\s*/, '');
      onChange(next);
      const pos = before.length + text.length;
      requestAnimationFrame(() => {
        el?.focus();
        el?.setSelectionRange(pos, pos);
      });
      return;
    }
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-[var(--radius-control)] border border-ink/15 focus-within:border-ink/50">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-ink/10 bg-ink/[0.02] px-1.5 py-1">
        {SNIPPETS.map((s) => (
          <button
            key={s.label}
            type="button"
            disabled={disabled}
            title={s.label}
            aria-label={s.label}
            onClick={() => insert(s)}
            className="grid size-7 place-items-center rounded text-ink-soft transition-colors hover:bg-ink/[0.07] hover:text-ink"
          >
            <s.icon className="size-3.5" strokeWidth={1.9} />
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-ink/10" />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setShowVars((v) => !v)}
          aria-expanded={showVars}
          className={clsx('inline-flex h-7 items-center gap-1 rounded px-2 text-xs transition-colors', showVars ? 'bg-ink/[0.08] text-ink' : 'text-ink-soft hover:bg-ink/[0.07] hover:text-ink')}
        >
          <Braces className="size-3.5" strokeWidth={1.9} /> Personalise
        </button>
      </div>
      {showVars && (
        <div className="flex flex-wrap gap-1 border-b border-ink/10 px-2 py-2">
          {MAIL_VARIABLES.map((v) => (
            <button
              key={v.key}
              type="button"
              title={`e.g. ${v.sample}`}
              onClick={() => insert({ text: v.key === 'firstName' ? '{{firstName|there}}' : `{{${v.key}}}` })}
              className="rounded border border-ink/10 px-2 py-0.5 font-mono text-[0.6875rem] text-ink-soft transition-colors hover:border-ink/30 hover:text-ink"
            >
              {v.label}
            </button>
          ))}
          <p className="w-full pt-1 text-[0.6875rem] text-ink-soft">Works in the subject, heading, body and button. {'{{firstName|there}}'} uses “there” when the name is missing.</p>
        </div>
      )}
      <textarea
        ref={ref}
        value={value}
        disabled={disabled}
        maxLength={10000}
        rows={11}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Body"
        placeholder={'Write your message. Blank line = new paragraph.\n\n- Lists start with a dash\n> Callouts start with >'}
        className="min-h-48 resize-y bg-transparent px-3 py-2.5 font-[inherit] text-[0.875rem] leading-relaxed outline-none"
      />
    </div>
  );
}
