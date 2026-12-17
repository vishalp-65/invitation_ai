'use client';

import { useState } from 'react';
import { PageHeader, Segmented } from '@/features/admin/ui';
import { useMe } from '@/lib/hooks';
import { Admins } from '@/features/admin/settings/admins';
import { Media } from '@/features/admin/settings/media';
import { MusicLibrary } from '@/features/admin/settings/music-library';
import { Privacy } from '@/features/admin/settings/privacy';
import { Switches } from '@/features/admin/settings/switches';

type Tab = 'switches' | 'admins' | 'media' | 'music' | 'privacy';

export default function AdminSettingsPage() {
  const { data: me } = useMe();
  const owner = !me?.adminScopes?.length || me.adminScopes.includes('owner');
  const content = owner || Boolean(me?.adminScopes?.includes('content'));
  const [tab, setTab] = useState<Tab>('switches');
  const tabs: Array<{ value: Tab; label: string }> = [
    { value: 'switches', label: 'Switches' },
    { value: 'admins', label: 'Admins & roles' },
    ...(content ? [{ value: 'media' as Tab, label: 'Landing media' }, { value: 'music' as Tab, label: 'Music library' }] : []),
    ...(owner ? [{ value: 'privacy' as Tab, label: 'Data requests' }] : []),
  ];

  return (
    <>
      <PageHeader title="Settings" description="Switch features off in an emergency, manage who can do what, replace landing media and music, and handle data-protection requests." />
      <div className="mb-5">
        <Segmented value={tab} onChange={setTab} label="Settings section" options={tabs} />
      </div>
      {tab === 'switches' && <Switches owner={owner} />}
      {tab === 'admins' && <Admins owner={owner} meId={me?.id} />}
      {tab === 'media' && <Media />}
      {tab === 'music' && <MusicLibrary />}
      {tab === 'privacy' && <Privacy />}
    </>
  );
}
