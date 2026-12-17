'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Film, Image as ImageIcon, RotateCcw, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { LoadError } from '@/components/ui/load-error';
import { Button } from '@/components/ui/button';
import { Badge, Card, shortDate, Skeleton } from '@/features/admin/ui';
import { call } from '@/features/admin/call';
import { api, ApiError } from '@/lib/api';
import { qk } from '@/lib/hooks';
import { confirmDialog } from '@/components/ui/confirm';
import { upload } from './upload';

interface MediaRow {
  slot: string;
  label: string;
  accept: string[];
  maxMb: number;
  url: string | null;
  custom: boolean;
  bytes: number | null;
  updatedAt: string | null;
}

// ---------------- Media ----------------

export function Media() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'media'], queryFn: () => api<MediaRow[]>('/admin/media') });
  const [busy, setBusy] = useState<string | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  async function replace(m: MediaRow, file: File) {
    if (!m.accept.includes(file.type)) return toast.error(`Use ${m.accept.join(', ')}`);
    if (file.size > m.maxMb * 1024 * 1024) return toast.error(`Keep it under ${m.maxMb} MB so it loads on mobile data.`);
    setBusy(m.slot);
    try {
      const key = await upload(file, `/admin/media/${m.slot}/presign`);
      qc.setQueryData(['admin', 'media'], await call(api<MediaRow[]>(`/admin/media/${m.slot}`, { method: 'PUT', json: { key } }), `${m.label} replaced`));
      void qc.invalidateQueries({ queryKey: qk.offers });
    } catch (e) {
      if (!(e instanceof ApiError)) toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function reset(m: MediaRow) {
    if (!(await confirmDialog(`Go back to the original ${m.label.toLowerCase()}?`))) return;
    qc.setQueryData(['admin', 'media'], await call(api<MediaRow[]>(`/admin/media/${m.slot}`, { method: 'DELETE' }), 'Back to the original'));
    void qc.invalidateQueries({ queryKey: qk.offers });
  }

  if (!data && isError) return <LoadError onRetry={refetch} />;
  if (isLoading || !data) return <Skeleton className="h-72" />;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {data.map((m) => {
        const video = m.accept[0]?.startsWith('video/');
        return (
          <Card key={m.slot} title={m.label} description={`${m.accept.map((a) => a.split('/')[1]).join(', ')} · up to ${m.maxMb} MB`}>
            <div className="relative aspect-video overflow-hidden rounded-[var(--radius-control)] border border-ink/10 bg-ink/[0.03]">
              {m.url ? (
                video ? (
                  <video src={m.url} muted loop playsInline autoPlay className="h-full w-full object-cover" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.url} alt="" className="h-full w-full object-cover" />
                )
              ) : (
                <div className="grid h-full place-items-center text-ink-soft">{video ? <Film /> : <ImageIcon />}</div>
              )}
              <span className="absolute left-2 top-2">{m.custom ? <Badge tone="info">Replaced {m.updatedAt ? shortDate(m.updatedAt) : ''}</Badge> : <Badge>Original</Badge>}</span>
            </div>
            <div className="mt-3 flex gap-2">
              <input ref={(el) => void (inputs.current[m.slot] = el)} type="file" accept={m.accept.join(',')} className="hidden" onChange={(e) => (e.target.files?.[0] && void replace(m, e.target.files[0]), (e.target.value = ''))} />
              <Button size="sm" variant="line" loading={busy === m.slot} onClick={() => inputs.current[m.slot]?.click()}>
                <Upload className="size-4" /> Replace
              </Button>
              {m.custom && (
                <Button size="sm" variant="quiet" onClick={() => void reset(m)}>
                  <RotateCcw className="size-4" /> Use original
                </Button>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
