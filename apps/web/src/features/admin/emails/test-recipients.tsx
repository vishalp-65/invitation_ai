'use client';

import { useEffect, useState } from 'react';

/** Extra test recipients (teammates), remembered on this device. */
export function useTestRecipients() {
  const [text, setText] = useState('');
  useEffect(() => setText(localStorage.getItem('noyta.admin.testTo') ?? ''), []);
  const update = (v: string) => {
    setText(v);
    localStorage.setItem('noyta.admin.testTo', v);
  };
  const list = text
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))
    .slice(0, 5);
  return { text, setText: update, list };
}

export function TestRecipientsInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Also send tests to… (up to 5 teammate emails)"
      aria-label="Also send test emails to"
      className="h-8 w-full rounded-[var(--radius-control)] border border-ink/10 bg-transparent px-2.5 text-[0.8125rem] outline-none placeholder:text-ink-soft focus:border-ink/40"
    />
  );
}
