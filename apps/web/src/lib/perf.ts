'use client';

/**
 * Device tier. "lite" = a low-end phone / slow connection / data saver: the landing page swaps its
 * scroll-driven 3D, canvases, video and blur effects for static layouts. Decided before first paint
 * by LITE_BOOT_SCRIPT (perf-boot.ts), which sets `data-perf="lite"` on <html>.
 * A plain read for effects and canvas loops; false on the server.
 */
export const isLite = () => typeof document !== 'undefined' && document.documentElement.dataset.perf === 'lite';
