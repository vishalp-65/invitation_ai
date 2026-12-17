'use client';

import { SITE_VIBES, WORDING_TONES, type SiteDoc } from '@cardai/shared';
import { useMutation } from '@tanstack/react-query';
import { Sparkles, Wand2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Chip, Field, Textarea } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import { PanelGroup } from './panel-group';
import { OPTION_LABEL } from './option-labels';

export function AiPanel({
  eventId,
  beforeDraft,
  onDraft,
}: {
  eventId: string;
  beforeDraft: () => Promise<void>;
  onDraft: (doc: SiteDoc) => void;
}) {
  const [story, setStory] = useState('');
  const [tone, setTone] = useState<(typeof WORDING_TONES)[number]>('warm');
  const [vibe, setVibe] = useState<(typeof SITE_VIBES)[number]>('royal');
  const draft = useMutation({
    mutationFn: async () => {
      await beforeDraft();
      return api<SiteDoc>(`/events/${eventId}/site/draft`, {
        method: 'POST',
        json: { story: story || undefined, tone, vibe },
      });
    },
    onSuccess: (doc) => {
      onDraft(doc);
      toast.success('Your page is written. Check every section and edit anything.');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'AI is busy, try again'),
  });
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl bg-primary p-5 text-on-primary">
        <Sparkles className="size-6" aria-hidden />
        <h3 className="mt-2 text-xl">Write my page with AI</h3>
        <p className="mt-1 text-sm opacity-85">
          Tell us a little about the people and the celebration. AI writes the welcome note, intros,
          story, dress code and FAQs in your invitation’s language, and picks an opening and
          character. Your layout stays as it is.
        </p>
      </div>
      <Field
        label="Your story (optional)"
        hint="Only what you write here is used: no made-up facts."
      >
        {(id, d) => (
          <Textarea
            id={id}
            aria-describedby={d}
            rows={7}
            maxLength={2000}
            value={story}
            onChange={(e) => setStory(e.target.value)}
            placeholder={
              'We met at college in Pune in 2019. Rahul proposed at Marine Drive in 2024. Priya loves dancing, Rahul is a cricket fan. Haldi is outdoors — wear yellow!'
            }
          />
        )}
      </Field>
      <PanelGroup title="Tone">
        <div className="flex flex-wrap gap-2">
          {WORDING_TONES.map((t) => (
            <Chip key={t} selected={tone === t} onClick={() => setTone(t)}>
              {OPTION_LABEL[t]}
            </Chip>
          ))}
        </div>
      </PanelGroup>
      <PanelGroup title="Vibe">
        <div className="flex flex-wrap gap-2">
          {SITE_VIBES.map((v) => (
            <Chip key={v} selected={vibe === v} onClick={() => setVibe(v)}>
              {OPTION_LABEL[v]}
            </Chip>
          ))}
        </div>
      </PanelGroup>
      <Button size="lg" loading={draft.isPending} onClick={() => draft.mutate()}>
        <Wand2 className="size-5" /> Write my page
      </Button>
    </div>
  );
}
