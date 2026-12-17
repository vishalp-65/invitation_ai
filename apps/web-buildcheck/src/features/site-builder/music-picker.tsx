'use client';

import {
  getSiteDesign,
  MUSIC_TRACKS,
  AUDIO_ACCEPT,
  designTrackId,
  type SiteDoc,
} from '@cardai/shared';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { uploadAudio } from '@/lib/upload';
import { TrackPreview, useMusicLibrary } from '@/components/ui/track-preview';
import type { EditorCtx } from './section-editor';
import { PanelGroup } from './panel-group';

/** The website's music: a library track, the host's own song, or none. */
export function MusicPicker({
  doc,
  setDoc,
  ctx,
}: {
  doc: SiteDoc;
  setDoc: (fn: (d: SiteDoc) => void) => void;
  ctx?: EditorCtx;
}) {
  const [uploading, setUploading] = useState(false);
  const songUrl = doc.music?.assetId ? ctx?.assets[doc.music.assetId] : undefined;
  async function uploadSong(file: File) {
    if (!ctx) return;
    setUploading(true);
    try {
      const a = await uploadAudio(ctx.eventId, file);
      ctx.addAsset(a.id, a.url);
      setDoc((d) => void (d.music = { ...d.music, assetId: a.id }));
      toast.success('Song added');
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setUploading(false);
    }
  }
  const track = doc.music?.track ?? 'auto';
  const { data: library } = useMusicLibrary();
  // What "Listen" plays for the dropdown choice ("Match the design" → the design's mood track).
  const previewId =
    track === 'none' ? null : track === 'auto' ? designTrackId(getSiteDesign(doc.design)) : track;
  const previewUrl = previewId ? library?.find((t) => t.id === previewId)?.url : null;
  return (
    <PanelGroup
      title="Music"
      hint="Starts when a guest opens the website (or on their first tap, if the browser blocks sound). Your own uploaded song always wins. Press Listen to hear a track first."
    >
      <div className="flex items-center gap-2">
        <Select
          aria-label="Background music"
          value={track}
          onChange={(e) =>
            setDoc(
              // Keep an uploaded song: it still wins until the host removes it.
              (d) =>
                void (d.music = {
                  ...d.music,
                  track: e.target.value as SiteDoc['music']['track'],
                }),
            )
          }
        >
          <option value="auto">
            {doc.design ? 'Match the design' : 'None until you pick a design or a track'}
          </option>
          <option value="none">No music</option>
          {MUSIC_TRACKS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </Select>
        <TrackPreview url={previewUrl} />
      </div>
      {ctx && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex">
            <input
              type="file"
              accept={AUDIO_ACCEPT}
              hidden
              onChange={(e) => (
                e.target.files?.[0] && uploadSong(e.target.files[0]),
                (e.target.value = '')
              )}
            />
            <span className="inline-flex h-9 cursor-pointer items-center rounded-[8px] border border-ink/10 px-3 text-sm font-medium">
              {uploading
                ? 'Uploading…'
                : songUrl
                  ? 'Replace my song'
                  : 'Upload my own song (MP3, M4A)'}
            </span>
          </label>
          {songUrl && (
            <>
              <audio src={songUrl} controls preload="none" className="h-9 max-w-full" />
              <Button
                size="sm"
                variant="quiet"
                onClick={() =>
                  setDoc((d) => void (d.music = { ...d.music, assetId: undefined }))
                }
              >
                Remove
              </Button>
            </>
          )}
          <p className="w-full text-xs text-ink-soft">
            Only upload music you have the right to use. It plays instead of the library
            track.
          </p>
        </div>
      )}
    </PanelGroup>
  );
}
