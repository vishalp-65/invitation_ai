import { ALL_BUILTIN_TEMPLATES, BUILTIN_TEMPLATES } from '@cardai/shared';
import { describe, expect, it } from 'vitest';
import { resolveTemplate } from './load-props.js';

/** A database that answers every select with `rows`. */
const dbWith = (rows: unknown[]) => ({ db: { select: () => ({ from: () => ({ where: async () => rows }) }) } }) as never;

describe('resolveTemplate', () => {
  it('finds every built-in design, retired ones too, so older invitations still render', async () => {
    const retired = ALL_BUILTIN_TEMPLATES.filter((t) => t.retired);
    expect(retired.length).toBeGreaterThan(0);
    for (const t of ALL_BUILTIN_TEMPLATES) expect((await resolveTemplate(dbWith([]), t.id)).id).toBe(t.id);
  });

  it('keeps the base design of an admin template after that base is retired', async () => {
    const base = ALL_BUILTIN_TEMPLATES.find((t) => t.retired && t.theme !== BUILTIN_TEMPLATES[0]!.theme)!;
    const got = await resolveTemplate(dbWith([{ base: base.id }]), 'adm-x');
    expect(got).toEqual({ id: 'adm-x', layout: base.layout, theme: base.theme });
  });

  it('refuses an id nobody knows', async () => {
    await expect(resolveTemplate(dbWith([]), 'no-such-design')).rejects.toThrow('not found');
  });
});
