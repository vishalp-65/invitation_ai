'use client';

import { AUDIO_ACCEPT, audioTypeOf } from '@cardai/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Music, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { LoadError } from '@/components/ui/load-error';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { Card, Empty, Skeleton, Table, Toggle } from '@/features/admin/ui';
import { call } from '@/features/admin/call';
import { api, ApiError } from '@/lib/api';
import { confirmDialog } from '@/components/ui/confirm';
import { upload } from './upload';

interface Track {
  id: string;
  title: string;
  mood: string;
  durationSec: number;
  license: string;
  active: boolean;
  url: string;
  uses: number;
}

// ---------------- Music ----------------

export function MusicLibrary() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'music'], queryFn: () => api<Track[]>('/admin/music') });
  const [editing, setEditing] = useState<Track | 'new' | null>(null);
  const save = async (t: Track, active: boolean) => {
    qc.setQueryData(['admin', 'music'], await call(api<Track[]>('/admin/music', { method: 'PUT', json: { id: t.id, title: t.title, mood: t.mood, durationSec: t.durationSec, license: t.license, active } }), active ? 'Track on' : 'Track hidden'));
  };
  return (
    <Card
      title="Music library"
      description="Songs customers can pick for their video and website. Only add music you hold a licence for."
      pad={false}
      action={
        <Button size="sm" variant="line" onClick={() => setEditing('new')}>
          <Plus className="size-4" /> Add song
        </Button>
      }
    >
      {!data && isError ? (
        <LoadError className="m-5" onRetry={refetch} />
      ) : isLoading || !data ? (
        <Skeleton className="m-5 h-40" />
      ) : !data.length ? (
        <div className="p-5">
          <Empty icon={<Music />} title="No songs yet">
            Add shehnai, sitar or dhol tracks so customers can choose them.
          </Empty>
        </div>
      ) : (
        <Table head={['Song', 'Mood', 'Length', 'Used by', 'Licence', 'On', '']}>
          {data.map((t) => (
            <tr key={t.id}>
              <td>
                <p className="font-medium">{t.title}</p>
                <audio src={t.url} controls preload="none" className="mt-1 h-8 w-56" />
              </td>
              <td className="capitalize">{t.mood}</td>
              <td className="tabular-nums">{Math.floor(t.durationSec / 60)}:{String(t.durationSec % 60).padStart(2, '0')}</td>
              <td className="tabular-nums">{t.uses}</td>
              <td className="max-w-40 truncate text-xs text-ink-soft">{t.license}</td>
              <td>
                <Toggle checked={t.active} onChange={(v) => void save(t, v).catch(() => undefined)} label="Available" />
              </td>
              <td>
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="quiet" className="h-8 px-3" onClick={() => setEditing(t)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="quiet"
                    className="h-8 px-2"
                    aria-label={`Delete ${t.title}`}
                    onClick={async () => {
                      if (!(await confirmDialog(`Delete “${t.title}” and its file?`))) return;
                      try {
                        await api(`/admin/music/${t.id}`, { method: 'DELETE' });
                        toast.success('Song deleted');
                        void qc.invalidateQueries({ queryKey: ['admin', 'music'] });
                      } catch (e) {
                        toast.error(e instanceof ApiError ? e.message : 'Could not delete');
                      }
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {editing && <TrackDialog track={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={(rows) => qc.setQueryData(['admin', 'music'], rows)} />}
    </Card>
  );
}

function TrackDialog({ track, onClose, onSaved }: { track: Track | null; onClose: () => void; onSaved: (rows: Track[]) => void }) {
  const [title, setTitle] = useState(track?.title ?? '');
  const [mood, setMood] = useState(track?.mood ?? 'shehnai');
  const [license, setLicense] = useState(track?.license ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(track?.durationSec ?? 0);
  const [busy, setBusy] = useState(false);

  function pick(picked: File) {
    // Windows may label MP3s `audio/mp3` or leave the type empty: send the standard type.
    const type = audioTypeOf(picked);
    if (!type) return void toast.error('Use an MP3, M4A, AAC or OGG file.');
    const f = picked.type === type ? picked : new File([picked], picked.name, { type });
    setFile(f);
    const src = URL.createObjectURL(f);
    const a = new Audio(src);
    a.onloadedmetadata = () => {
      setDuration(Math.round(a.duration));
      URL.revokeObjectURL(src);
    };
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const storageKey = file ? await upload(file, '/admin/music/presign') : undefined;
      const id = track?.id ?? title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) + '-' + Math.random().toString(36).slice(2, 6);
      onSaved(await call(api<Track[]>('/admin/music', { method: 'PUT', json: { id, title, mood, license, durationSec: Math.max(5, duration), active: track?.active ?? true, storageKey } }), 'Song saved'));
      onClose();
    } catch (err) {
      if (!(err instanceof ApiError)) toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={track ? `Edit ${track.title}` : 'Add a song'}>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <Field label="Audio file" hint={track ? 'Leave empty to keep the current file' : 'MP3, M4A, AAC or OGG, under 15 MB'}>
          {(id, d) => <Input id={id} aria-describedby={d} type="file" accept={AUDIO_ACCEPT} required={!track} onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />}
        </Field>
        <Field label="Title">{(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} required minLength={2} maxLength={60} />}</Field>
        <Field label="Mood" hint="e.g. shehnai, sitar, santoor, flute, dhol, qawwali, piano">
          {(id, d) => <Input id={id} aria-describedby={d} value={mood} onChange={(e) => setMood(e.target.value)} required maxLength={30} />}
        </Field>
        <Field label="Licence" hint="Where it is from and that you may use it commercially">
          {(id, d) => <Input id={id} aria-describedby={d} value={license} onChange={(e) => setLicense(e.target.value)} required minLength={2} maxLength={120} />}
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="line" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" size="sm" loading={busy}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
