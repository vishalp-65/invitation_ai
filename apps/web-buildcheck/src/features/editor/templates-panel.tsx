'use client';

import { useL } from '@/lib/use-l';
import { buildDesign, groupByFamily, type TemplateDefinition } from '@cardai/shared';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  NoTemplates,
  TemplateSearchBar,
  useTemplateSearch,
} from '@/components/invite/template-search';
import { useTemplates } from '@/lib/template-hooks';
import { Seg } from './controls';
import { useEditor } from './store';
import { BlankStart } from './scratch-panels';
import type { PanelProps } from './panel-props';
import { MyTemplates } from './my-templates';
import { TemplateTile } from './template-tile';

export function TemplatesPanel({ event, data, close }: PanelProps) {
  const L = useL();
  const { data: templates } = useTemplates(event.type);
  const search = useTemplateSearch(templates);
  const families = useMemo(() => groupByFamily(search.results), [search.results]);
  const current = useEditor((s) => s.doc?.templateId);
  const [cat, setCat] = useState<'all' | 'mine' | NonNullable<TemplateDefinition['category']>>(
    'all',
  );
  const shown = families.filter((f) => cat === 'all' || f.variants[0]!.category === cat);

  function apply(t: TemplateDefinition) {
    if (!data) return;
    const doc = buildDesign({
      template: t,
      data,
      language: event.language,
      eventType: event.type,
      community: event.community,
    });
    useEditor.getState().replace(doc);
    toast.success(L('Switched to {name}', { name: t.family?.name ?? t.name }), {
      action: { label: L('Undo'), onClick: () => useEditor.getState().undo() },
    });
    close();
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <BlankStart close={close} />
      <p className="text-sm text-ink-soft">
        {L('Your names, date and venue move to the new design. Undo brings your old one back.')}
      </p>
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <Seg
          scroll
          label={L('Category')}
          value={cat}
          onChange={setCat}
          options={[
            { v: 'all', label: 'All' },
            { v: 'mine', label: 'Mine' },
            { v: 'wedding', label: 'Wedding' },
            { v: 'kids', label: 'Kids' },
            { v: 'festival', label: 'Festivals' },
            { v: 'travel', label: 'Travel' },
            { v: 'religious', label: 'Religious' },
            { v: 'business', label: 'Business' },
          ]}
        />
      </div>
      {cat !== 'mine' && (
        <TemplateSearchBar
          state={search.state}
          onChange={search.setState}
          compact
          count={shown.length}
        />
      )}
      {cat === 'mine' ? (
        <MyTemplates event={event} data={data} close={close} />
      ) : shown.length === 0 ? (
        <NoTemplates onReset={search.reset} />
      ) : (
        <ul className="grid grid-cols-2 gap-3">
          {shown.map((f) => (
            <TemplateTile
              key={f.id}
              name={f.name}
              variants={f.variants}
              current={current}
              onPick={apply}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
