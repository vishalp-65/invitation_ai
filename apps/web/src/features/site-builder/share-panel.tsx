'use client';

import { qk } from '@/lib/hooks';
import {
  getLanguage,
  LANGUAGES,
  type EventContent,
  type EventDto,
  type SiteDoc,
  type SiteSettingsDto,
} from '@cardai/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Languages, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import { CustomLink } from './custom-link';
import { PanelGroup } from './panel-group';
import { TierChip } from './tier-chip';

export function SharePanel({
  event,
  settings,
  doc,
  setDoc,
  onUpgrade,
}: {
  event: EventDto;
  settings: SiteSettingsDto;
  doc: SiteDoc;
  setDoc: (fn: (d: SiteDoc) => void) => void;
  onUpgrade: () => void;
}) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: qk.site(event.id) });
  const [password, setPassword] = useState('');
  const [altLang, setAltLang] = useState<string>(
    doc.alt?.language ?? (event.language === 'en' ? 'hi' : 'en'),
  );
  const royale = settings.tier === 'royale';
  const fail = (err: unknown) =>
    err instanceof ApiError && err.requiredFeature
      ? onUpgrade()
      : toast.error((err as Error).message);

  const savePassword = useMutation({
    mutationFn: (pw: string | null) =>
      api(`/events/${event.id}/site/password`, { method: 'PUT', json: { password: pw } }),
    onSuccess: (_, pw) => {
      toast.success(pw ? 'Password set' : 'Password removed');
      setPassword('');
      void refresh();
    },
    onError: fail,
  });
  const translate = useMutation({
    mutationFn: () =>
      api<EventContent>('/ai/translate', {
        method: 'POST',
        json: { eventId: event.id, targetLanguage: altLang },
      }),
    onSuccess: (content) => {
      setDoc(
        (d) =>
          void (d.alt = { language: altLang as NonNullable<SiteDoc['alt']>['language'], content }),
      );
      toast.success(`${getLanguage(altLang).name} version added. Guests can switch with one tap.`);
    },
    onError: fail,
  });

  return (
    <div className="flex flex-col gap-8">
      <PanelGroup title="Link" hint="Every guest also gets their own personal link in the Guests tab.">
        <CustomLink eventId={event.id} settings={settings} onUpgrade={onUpgrade} />
        {settings.expiresAt && (
          <p className="text-sm text-ink-soft">
            Online until{' '}
            {new Date(settings.expiresAt).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
            .
          </p>
        )}
      </PanelGroup>

      <PanelGroup
        title="Who can open it"
        hint={royale ? undefined : 'Private access is part of Site Royale.'}
      >
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['link', 'Anyone with the link'],
              ['guests', 'Only my guests (personal links)'],
              ['password', 'Password'],
            ] as const
          ).map(([m, label]) => (
            <TierChip
              key={m}
              need={m === 'link' ? 'free' : 'royale'}
              tier={settings.tier}
              selected={doc.access.mode === m}
              onClick={() => setDoc((d) => void (d.access.mode = m))}
            >
              {label}
            </TierChip>
          ))}
        </div>
        {doc.access.mode === 'password' && (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Input
                type="text"
                placeholder={settings.hasPassword ? 'New password' : 'Set a password'}
                value={password}
                maxLength={64}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button
                onClick={() => savePassword.mutate(password)}
                disabled={password.length < 4}
                loading={savePassword.isPending}
              >
                Save
              </Button>
            </div>
            {settings.hasPassword ? (
              <Button
                variant="quiet"
                size="sm"
                className="self-start"
                onClick={() => savePassword.mutate(null)}
              >
                Remove password
              </Button>
            ) : (
              <p className="text-sm text-sindoor">
                Set a password, otherwise only personal links can open the page.
              </p>
            )}
          </div>
        )}
      </PanelGroup>

      <PanelGroup
        title="Second language"
        hint={
          royale
            ? 'Guests switch with one tap: Hindi for Dadi, English for friends.'
            : 'Part of Site Royale.'
        }
      >
        {doc.alt ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 bg-ink/[0.03] p-3">
            <span className="flex items-center gap-2 font-medium">
              <Languages className="size-4" aria-hidden /> {getLanguage(doc.alt.language).name}
            </span>
            <Button
              size="sm"
              variant="danger"
              onClick={() => setDoc((d) => void (d.alt = undefined))}
            >
              Remove
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Select
              value={altLang}
              onChange={(e) => setAltLang(e.target.value)}
              aria-label="Second language"
            >
              {LANGUAGES.filter((l) => l.code !== event.language).map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} — {l.nativeName}
                </option>
              ))}
            </Select>
            <Button
              onClick={() => (royale ? translate.mutate() : onUpgrade())}
              loading={translate.isPending}
            >
              <Sparkles className="size-4" /> Translate
            </Button>
          </div>
        )}
      </PanelGroup>
    </div>
  );
}
