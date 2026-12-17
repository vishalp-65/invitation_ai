import { api } from '@/lib/api';

/** Presigned upload straight to storage, then the API checks and records it. */
export async function upload(file: File, presignPath: string): Promise<string> {
  const p = await api<{ key: string; uploadUrl: string; headers: Record<string, string> }>(presignPath, { method: 'POST', json: { contentType: file.type, bytes: file.size } });
  const res = await fetch(p.uploadUrl, { method: 'PUT', body: file, headers: p.headers });
  if (!res.ok) throw new Error('Upload failed');
  return p.key;
}
