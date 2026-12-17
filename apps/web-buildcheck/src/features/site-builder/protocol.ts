import type { PublicSiteDto, SiteDoc, SiteEdit } from '@cardai/shared';

/** What the host picked on the canvas. */
export interface CanvasSelection {
  /** Element edit key (`data-e`). */
  key: string;
  kind: 'text' | 'photo';
  /** Photos: sits in a frame of its own (overlays need one; a bare layout image has none). */
  framed: boolean;
  /** Section the element sits in. */
  section: string | null;
  /** Words as shown (for texts). */
  text: string;
}

export type SectionAction = 'up' | 'down' | 'hide' | 'duplicate' | 'delete' | 'edit' | 'add';

/** What dragging a selected photo does: move it on the page, slide the image in its frame, or cut its edges. */
export type PhotoMode = 'move' | 'adjust' | 'crop';

/** Messages between the builder and its preview iframe (same origin only). */
export type PreviewMessage =
  // `data` only travels when it changed (it is the big part); the frame keeps the last one.
  | { type: 'site-preview'; data?: PublicSiteDto; doc: SiteDoc; replay: number }
  | { type: 'site-scroll'; sectionId: string }
  | { type: 'site-preview-ready' }
  // builder → canvas
  | { type: 'site-editor'; on: boolean; key: string | null; section: string | null; photoMode: PhotoMode }
  | { type: 'site-type'; key: string }
  // canvas → builder
  | { type: 'site-select'; sel: CanvasSelection | null; section: string | null }
  | { type: 'site-edit'; key: string; patch: Partial<SiteEdit> }
  | { type: 'site-text'; key: string; text: string }
  | { type: 'site-section'; id: string; action: SectionAction }
  | { type: 'site-key'; key: 'undo' | 'redo' };
