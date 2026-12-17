import type { DesignElement } from '@cardai/shared';
import { canvasHeight, useEditor } from './store';

/** Height of the open canvas (story, 5:7 card or square). */
export const openCanvasHeight = () => canvasHeight(useEditor.getState());

/** Drops a new layer in the middle of the visible page. */
export function place(el: DesignElement) {
  useEditor.getState().add(el);
}
