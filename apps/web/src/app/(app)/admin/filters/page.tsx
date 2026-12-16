'use client';

import { BUILTIN_TEMPLATES, customFacetId, groupByFamily } from '@cardai/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Plus, Search, Tags } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { Badge, Empty, PageHeader, Skeleton, Table, Toggle } from '@/features/admin/ui';
import { LoadError } from '@/components/ui/load-error';
import { api } from '@/lib/api';

interface TagRow {
  id: string;
  label: string;
  labelHi: string | null;
  facet: string;
  keywords: string[];
  targets: string[];
  sortOrder: number;
  active: boolean;
  updatedAt: string;
}

type Draft = Omit<TagRow, 'updatedAt'> & { isNew: boolean };

const KEY = ['admin', 'filter-tags'] as const;
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
const blank = (): Draft => ({ id: '', label: '', labelHi: '', facet: 'Collection', keywords: [], targets: [], sortOrder: 100, active: true, isNew: true });

/** Built-in design families an admin can tag (colourways follow their family). */
const FAMILIES = groupByFamily(BUILTIN_TEMPLATES.filter((t) => !t.retired)).map((f) => ({ id: f.id, name: f.name, thumb: f.variants[0]!.id }));

/**
 * Gallery filter tags: collections, themes and any other heading admins want. Each heading becomes a
 * filter group on /templates; each tag carries search words and the designs it applies to.
 */
export default function AdminFiltersPage() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: KEY, queryFn: () => api<{ items: TagRow[] }>('/admin/filter-tags') });
  const [draft, setDraft] = useState<Draft | null>(null);
  const done = () => {
    void qc.invalidateQueries({ queryKey: KEY });
    void qc.invalidateQueries({ queryKey: ['filter-tags'] });
    void qc.invalidateQueries({ queryKey: ['templates'] });
  };
  const save = useMutation({
    mutationFn: (d: Draft) =>
      api(`/admin/filter-tags/${d.id}`, {
        method: 'PUT',
        json: { label: d.label, labelHi: d.labelHi || null, facet: d.facet, keywords: d.keywords, targets: d.targets, sortOrder: d.sortOrder, active: d.active },
      }),
    onSuccess: () => {
      toast.success('Saved. The gallery picks it up within a minute.');
      setDraft(null);
      done();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/admin/filter-tags/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Tag deleted');
      setDraft(null);
      done();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const headings = useMemo(() => [...new Set((data?.items ?? []).map((t) => t.facet))], [data]);
  const familyName = useMemo(() => new Map(FAMILIES.map((f) => [f.id, f.name])), []);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Gallery filters"
        description="Your own filter groups on the templates gallery (Collection, Theme…). Built-in filters (occasion type, style, mood, colour, photo, tradition) come from the designs themselves."
        actions={
          <Button size="sm" onClick={() => setDraft(blank())}>
            <Plus className="size-4" /> New tag
          </Button>
        }
      />
      {isLoading && <Skeleton className="h-64" />}
      {!data && isError && <LoadError onRetry={refetch} />}
      {data && data.items.length === 0 && (
        <Empty icon={<Tags />} title="No tags yet">
          Make a tag like “Trending this Diwali” or “Under ₹99”, pick its designs, and it appears as a filter for everyone.
        </Empty>
      )}
      {data && data.items.length > 0 && (
        <section className="overflow-clip rounded-[var(--radius-card)] border border-ink/10 bg-surface">
          <Table head={['Tag', 'Filter group', 'Designs', 'Search words', 'Shown', '']}>
            {data.items.map((t) => (
              <tr key={t.id} className="cursor-pointer" onClick={() => setDraft({ ...t, isNew: false })}>
                <td>
                  <p className="font-medium">{t.label}</p>
                  <p className="text-xs text-ink-soft">
                    ?{customFacetId(t.facet)}={t.id}
                    {t.labelHi ? ` · ${t.labelHi}` : ''}
                  </p>
                </td>
                <td>{t.facet}</td>
                <td className="max-w-xs text-sm text-ink-soft">
                  <span className="tabular-nums text-ink">{t.targets.length}</span>
                  {t.targets.length > 0 && ` · ${t.targets.slice(0, 3).map((x) => familyName.get(x) ?? x).join(', ')}${t.targets.length > 3 ? '…' : ''}`}
                </td>
                <td className="max-w-xs truncate text-sm text-ink-soft">{t.keywords.join(', ') || '—'}</td>
                <td>{t.active ? <Badge tone="good">Live</Badge> : <Badge>Hidden</Badge>}</td>
                <td className="text-right text-sm text-ink-soft">Edit</td>
              </tr>
            ))}
          </Table>
        </section>
      )}

      {draft && <TagDialog draft={draft} headings={headings} onChange={setDraft} onClose={() => setDraft(null)} onSave={() => save.mutate(draft)} saving={save.isPending} onDelete={draft.isNew ? undefined : () => remove.mutate(draft.id)} />}
    </div>
  );
}

function TagDialog({
  draft: d,
  headings,
  onChange,
  onClose,
  onSave,
  saving,
  onDelete,
}: {
  draft: Draft;
  headings: string[];
  onChange: (d: Draft) => void;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
  onDelete?: () => void;
}) {
  const [q, setQ] = useState('');
  const [onlyPicked, setOnlyPicked] = useState(false);
  const set = (patch: Partial<Draft>) => onChange({ ...d, ...patch });
  const picked = new Set(d.targets);
  const shown = FAMILIES.filter((f) => (!onlyPicked || picked.has(f.id)) && (!q || `${f.name} ${f.id}`.toLowerCase().includes(q.toLowerCase())));
  const valid = d.label.trim() && /^[a-z0-9][a-z0-9-]*$/.test(d.id) && d.facet.trim();

  return (
    <Dialog open onClose={onClose} title={d.isNew ? 'New filter tag' : `Edit “${d.label}”`} size="lg" focusField={false}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name (English)">{(id) => <Input id={id} value={d.label} maxLength={40} onChange={(e) => set({ label: e.target.value, ...(d.isNew ? { id: slug(e.target.value) } : {}) })} placeholder="Trending this Diwali" />}</Field>
        <Field label="Name (Hindi)" hint="Optional">{(id) => <Input id={id} value={d.labelHi ?? ''} maxLength={40} onChange={(e) => set({ labelHi: e.target.value })} placeholder="इस दिवाली ट्रेंडिंग" />}</Field>
        <Field label="Filter group" hint="Tags with the same group show together. New name = new group.">
          {(id) => (
            <>
              <Input id={id} list="facet-headings" value={d.facet} maxLength={30} onChange={(e) => set({ facet: e.target.value })} />
              <datalist id="facet-headings">
                {headings.map((h) => (
                  <option key={h} value={h} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field label="Link id" hint={d.isNew ? 'Used in the address bar. Can’t change later.' : 'Fixed after creation.'}>
          {(id) => <Input id={id} value={d.id} disabled={!d.isNew} maxLength={48} onChange={(e) => set({ id: slug(e.target.value) })} />}
        </Field>
        <Field label="Search words" hint="Comma separated: deepavali, diya, festive offer">
          {(id) => (
            <Input
              id={id}
              defaultValue={d.keywords.join(', ')}
              onBlur={(e) =>
                set({
                  keywords: e.target.value
                    .split(',')
                    .map((x) => x.trim().toLowerCase())
                    .filter((x) => x.length > 1),
                })
              }
            />
          )}
        </Field>
        <div className="flex items-end gap-4">
          <Field label="Order">{(id) => <Input id={id} type="number" min={0} max={10000} value={d.sortOrder} onChange={(e) => set({ sortOrder: Number(e.target.value) || 0 })} className="w-24" />}</Field>
          <div className="flex h-10 items-center gap-2.5 text-sm">
            <Toggle checked={d.active} onChange={(active) => set({ active })} label="Show in the gallery" />
            <span aria-hidden>Show in the gallery</span>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">Designs ({d.targets.length})</p>
          <label className="relative ml-auto">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a design" className="h-9 rounded-[var(--radius-control)] border border-ink/15 bg-transparent pl-9 pr-3 text-sm outline-none focus-visible:border-ink" />
          </label>
          <button type="button" onClick={() => setOnlyPicked(!onlyPicked)} aria-pressed={onlyPicked} className={clsx('h-9 rounded-full border px-3 text-sm', onlyPicked ? 'border-primary bg-primary text-on-primary' : 'border-ink/15')}>
            Picked only
          </button>
        </div>
        <ul className="mt-3 grid max-h-72 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
          {shown.map((f) => {
            const on = picked.has(f.id);
            return (
              <li key={f.id}>
                <label className={clsx('flex cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-2.5 py-2 text-sm', on ? 'border-primary bg-primary/[0.07]' : 'border-ink/10 hover:border-ink/30')}>
                  <input type="checkbox" checked={on} onChange={() => set({ targets: on ? d.targets.filter((x) => x !== f.id) : [...d.targets, f.id] })} className="accent-[var(--color-primary)]" />
                  <span className="truncate">{f.name}</span>
                </label>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-ink-soft">A family’s colourways all get the tag. Admin-published or marketplace templates can be added by id:</p>
        <Input
          className="mt-1.5"
          placeholder="adm-1a2b3c4d, mk-…"
          defaultValue={d.targets.filter((x) => !FAMILIES.some((f) => f.id === x)).join(', ')}
          onBlur={(e) => {
            const extra = e.target.value
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean);
            set({ targets: [...d.targets.filter((x) => FAMILIES.some((f) => f.id === x)), ...extra] });
          }}
        />
      </div>

      <div className="mt-6 flex items-center gap-2 border-t border-ink/10 pt-4">
        {onDelete && (
          <Button variant="danger" size="sm" onClick={() => window.confirm(`Delete “${d.label}”? It disappears from the gallery filters.`) && onDelete()}>
            Delete
          </Button>
        )}
        <Button variant="line" size="sm" className="ml-auto" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" disabled={!valid} loading={saving} onClick={onSave}>
          Save tag
        </Button>
      </div>
    </Dialog>
  );
}
