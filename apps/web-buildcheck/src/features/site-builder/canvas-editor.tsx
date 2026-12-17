'use client';

import { SECTION_INFO, siteEditClip, type SiteDoc, type SiteEdit } from '@cardai/shared';
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Plus, Settings2, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CanvasSelection, PhotoMode, PreviewMessage, SectionAction } from './protocol';

/**
 * Direct editing on the website preview (runs inside the preview iframe, builder only).
 *
 * Texts: click to select, drag to move, corners resize, the top dot rotates, double-click (or
 * tap again on phones) to type. Photos follow the builder's photo mode: Move (the frame on the
 * page, resize, rotate), Adjust (slide / zoom the image inside its frame) or Crop (drag the edge
 * bars). Wheel and pinch zoom. While dragging, styles go straight onto the element (no React
 * work per frame); the result is sent to the builder once, on release, and comes back in the
 * next document. The overlay loop sleeps while nothing moves.
 */

type Mode = 'move' | 'pan' | 'scale' | 'rotate' | 'zoom' | 'pinch' | 'crop';
type Edge = 'n' | 'e' | 's' | 'w';
interface Drag {
  mode: Mode;
  /** The element with the key. */
  el: HTMLElement;
  /** What moves / scales / rotates / crops: the text itself or a photo's frame. */
  box: HTMLElement;
  img: HTMLImageElement | null;
  key: string;
  x0: number;
  y0: number;
  /** Box centre and size at the start (viewport px). */
  cx: number;
  cy: number;
  w: number;
  h: number;
  edge?: Edge;
  start: SiteEdit;
  moved: boolean;
  /** Pinch: starting distance between the two fingers. */
  dist?: number;
  out: SiteEdit;
}

const TOUCHED_PROPS = ['translate', 'scale', 'rotate', 'object-position', 'transform', 'transform-origin', 'clip-path'];
const SNAP = 6;
/** Frames the overlay keeps tracking after the last change (entrance animations settle). */
const SETTLE_FRAMES = 120;
const round = (v: number, d = 1) => Math.round(v * d) / d;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function post(m: PreviewMessage) {
  window.parent.postMessage(m, window.location.origin);
}

const isPhoto = (el: HTMLElement) => el.dataset.ek === 'photo';
function imgOf(el: HTMLElement): HTMLImageElement | null {
  return el instanceof HTMLImageElement ? el : el.querySelector('img');
}
/**
 * What moves, resizes and crops: a photo keyed on its <img> moves with its frame when the parent
 * is marked as that frame (`data-ef`); otherwise (a layout design's photo inside a bigger block)
 * the image itself. Mirrors the selectors in `siteEditsCss`.
 */
function boxOf(el: HTMLElement): HTMLElement {
  return el instanceof HTMLImageElement && el.parentElement?.hasAttribute('data-ef') ? el.parentElement : el;
}

function findEl(key: string | null): HTMLElement | null {
  return key ? document.querySelector<HTMLElement>(`[data-e="${CSS.escape(key)}"]`) : null;
}

function selectionOf(el: HTMLElement): CanvasSelection {
  return {
    key: el.dataset.e!,
    kind: isPhoto(el) ? 'photo' : 'text',
    framed: boxOf(el) !== el || !(el instanceof HTMLImageElement),
    section: el.closest<HTMLElement>('[data-section]')?.dataset.section ?? null,
    text: isPhoto(el) ? '' : (el.innerText || '').replace(/\s+\n/g, '\n').replace(/[ \t]+/g, ' ').trim(),
  };
}

function hintFor(el: HTMLElement | null, mode: PhotoMode): string {
  if (!el) return '';
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (!isPhoto(el)) return coarse ? 'Drag to move · tap again to type' : 'Drag to move · double-click to type';
  if (mode === 'adjust') return coarse ? 'Slide the photo · pinch to zoom' : 'Drag to slide the photo · scroll to zoom';
  if (mode === 'crop') return 'Drag the edge bars to crop';
  return coarse ? 'Drag to move · pinch to resize' : 'Drag to move · corners resize';
}

export function CanvasEditor({
  doc,
  selKey,
  selSection,
  typeKey,
  photoMode,
}: {
  doc: SiteDoc;
  selKey: string | null;
  selSection: string | null;
  typeKey: { key: string; n: number } | null;
  photoMode: PhotoMode;
}) {
  const hoverRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const secRef = useRef<HTMLDivElement>(null);
  const chipRef = useRef<HTMLDivElement>(null);
  const guideRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLSpanElement>(null);
  const [chipId, setChipId] = useState<string | null>(null);

  const docRef = useRef(doc);
  docRef.current = doc;
  const sel = useRef<string | null>(selKey);
  sel.current = selKey;
  const selSec = useRef<string | null>(selSection);
  selSec.current = selSection;
  const pmode = useRef<PhotoMode>(photoMode);
  pmode.current = photoMode;
  const hover = useRef<{ el: HTMLElement | null; section: HTMLElement | null }>({ el: null, section: null });
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const touched = useRef(new Set<HTMLElement>());
  const typing = useRef<{ el: HTMLElement; ed: HTMLDivElement; key: string; before: string } | null>(null);
  const nudge = useRef<{ t: ReturnType<typeof setTimeout> | null; patch: SiteEdit | null }>({ t: null, patch: null });
  const cache = useRef<{ key: string | null; el: HTMLElement | null }>({ key: null, el: null });
  const wakeRef = useRef<() => void>(() => undefined);

  /** The selected element, cached until React replaces it. */
  const selEl = useCallback((): HTMLElement | null => {
    const c = cache.current;
    if (c.key === sel.current && c.el?.isConnected) return c.el;
    cache.current = { key: sel.current, el: findEl(sel.current) };
    return cache.current.el;
  }, []);

  /** The element's saved edit (layout photo slots keep their crop in `custom.photos`). */
  const current = useCallback((key: string): SiteEdit => {
    const d = docRef.current;
    const e = d.edits?.[key] ?? {};
    if (key.startsWith('_kp.')) {
      const p = d.custom?.photos?.[key.slice(4)];
      return { ...e, fx: p?.fx ?? 50, fy: p?.fy ?? 50, zoom: p?.zoom ?? 1 };
    }
    return e;
  }, []);

  // A new document has the committed values: drop the live drag styles.
  useEffect(() => {
    for (const el of touched.current) for (const p of TOUCHED_PROPS) el.style.removeProperty(p);
    touched.current.clear();
    wakeRef.current();
  }, [doc]);
  useEffect(() => wakeRef.current(), [selKey, selSection, photoMode]);

  const setStyle = (el: HTMLElement, prop: string, value: string) => {
    el.style.setProperty(prop, value, 'important');
    touched.current.add(el);
  };

  // ---------- inline typing ----------
  const finishTyping = useCallback((save: boolean) => {
    const t = typing.current;
    if (!t) return;
    typing.current = null;
    const text = t.ed.innerText
      .split(String.fromCharCode(160))
      .join(' ')
      .split('\n')
      .map((l) => l.trimEnd())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    t.ed.remove();
    t.el.style.removeProperty('visibility');
    if (save && text !== t.before) post({ type: 'site-text', key: t.key, text });
  }, []);

  const startTyping = useCallback(
    (el: HTMLElement) => {
      if (isPhoto(el)) return;
      finishTyping(true);
      const key = el.dataset.e!;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const s = current(key).s ?? 1;
      const ed = document.createElement('div');
      ed.className = 'ed-typing';
      ed.dataset.edUi = '';
      try {
        ed.contentEditable = 'plaintext-only';
      } catch {
        ed.contentEditable = 'true';
      }
      if (ed.contentEditable !== 'plaintext-only') ed.contentEditable = 'true';
      const before = selectionOf(el).text;
      ed.textContent = before;
      Object.assign(ed.style, {
        left: `${Math.max(4, r.left)}px`,
        top: `${r.top}px`,
        minWidth: `${Math.max(80, Math.min(r.width, window.innerWidth - 8))}px`,
        maxWidth: `${window.innerWidth - 8}px`,
        fontFamily: cs.fontFamily,
        fontSize: `${parseFloat(cs.fontSize) * s}px`,
        fontWeight: cs.fontWeight,
        fontStyle: cs.fontStyle,
        lineHeight: cs.lineHeight,
        letterSpacing: cs.letterSpacing,
        textTransform: cs.textTransform,
        textAlign: cs.textAlign,
        color: cs.color,
      } satisfies Partial<CSSStyleDeclaration>);
      document.body.appendChild(ed);
      el.style.setProperty('visibility', 'hidden');
      typing.current = { el, ed, key, before };
      wakeRef.current();
      ed.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(ed);
      const ws = window.getSelection();
      ws?.removeAllRanges();
      ws?.addRange(range);
      ed.addEventListener('blur', () => finishTyping(true), { once: true });
      ed.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          finishTyping(false);
        } else if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          finishTyping(true);
        }
      });
    },
    [current, finishTyping],
  );

  // Builder asked to type into the selection ("Edit text" button).
  useEffect(() => {
    if (!typeKey) return;
    const el = findEl(typeKey.key);
    if (el) startTyping(el);
  }, [typeKey, startTyping]);

  // Selected element: touch drags move it instead of scrolling the page.
  useEffect(() => {
    const el = findEl(selKey);
    el?.setAttribute('data-ed-sel', '');
    if (el && el !== boxOf(el)) boxOf(el).setAttribute('data-ed-sel', '');
    return () => {
      el?.removeAttribute('data-ed-sel');
      if (el) boxOf(el).removeAttribute('data-ed-sel');
    };
  }, [selKey, doc]);

  // ---------- overlay positions: one rAF loop that sleeps once everything is still ----------
  useEffect(() => {
    let raf = 0;
    let still = 0;
    const chipIdRef = { current: null as string | null };
    const last = { box: '', hov: '', sec: '', chip: '', mode: '' };
    const place = (node: HTMLElement | null, r: { left: number; top: number; width: number; height: number } | null, k: 'box' | 'hov' | 'sec', pad = 0) => {
      if (!node) return false;
      const sig = r ? `${round(r.left)},${round(r.top)},${round(r.width)},${round(r.height)}` : '';
      if (sig === last[k]) return false;
      last[k] = sig;
      if (!r) {
        node.style.display = 'none';
        return true;
      }
      node.style.display = 'block';
      node.style.transform = `translate(${r.left - pad}px, ${r.top - pad}px)`;
      node.style.width = `${r.width + pad * 2}px`;
      node.style.height = `${r.height + pad * 2}px`;
      return true;
    };
    /** The box to draw for the selection: the photo's frame, shrunk to its crop in crop mode. */
    const selRect = (el: HTMLElement) => {
      const r = boxOf(el).getBoundingClientRect();
      if (!isPhoto(el) || pmode.current !== 'crop') return r;
      const live = drag.current?.mode === 'crop' ? { ...drag.current.start, ...drag.current.out } : current(el.dataset.e!);
      const t = (live.cT ?? 0) / 100;
      const ri = (live.cR ?? 0) / 100;
      const b = (live.cB ?? 0) / 100;
      const l = (live.cL ?? 0) / 100;
      return { left: r.left + r.width * l, top: r.top + r.height * t, width: r.width * (1 - l - ri), height: r.height * (1 - t - b) };
    };
    const tick = () => {
      raf = 0;
      if (document.hidden) return;
      let changed = false;
      const t = typing.current;
      if (t) {
        // The typing box follows its text (the phone keyboard scrolls the page).
        const r = t.el.getBoundingClientRect();
        t.ed.style.left = `${Math.max(4, r.left)}px`;
        t.ed.style.top = `${r.top}px`;
      }
      const el = t ? null : selEl();
      changed = place(boxRef.current, el ? selRect(el) : null, 'box', 3) || changed;
      const mode = el ? (isPhoto(el) ? pmode.current : 'text') : '';
      if (mode !== last.mode && boxRef.current) {
        last.mode = mode;
        boxRef.current.dataset.mode = mode;
      }
      const h = hover.current.el;
      changed = place(hoverRef.current, h && h !== el && h.isConnected && !drag.current ? boxOf(h).getBoundingClientRect() : null, 'hov', 2) || changed;
      const secId = selSec.current && !sel.current ? selSec.current : null;
      const secEl = secId ? document.querySelector<HTMLElement>(`[data-section="${CSS.escape(secId)}"]`) : null;
      changed = place(secRef.current, secEl?.getBoundingClientRect() ?? null, 'sec') || changed;
      // Section chip: the selected section, else the one under the pointer; sticks to the top.
      const chipSec = secEl ?? el?.closest<HTMLElement>('[data-section]') ?? hover.current.section;
      const chip = chipRef.current;
      if (chip) {
        const id = chipSec?.dataset.section ?? null;
        if (id !== chipIdRef.current) {
          chipIdRef.current = id;
          setChipId(id);
        }
        const r = chipSec?.getBoundingClientRect();
        const sig = r && !drag.current ? `${round(Math.max(8, Math.min(r.top + 8, r.bottom - 48)))}` : '';
        if (sig !== last.chip) {
          last.chip = sig;
          changed = true;
          chip.style.display = sig ? 'flex' : 'none';
          if (sig) chip.style.transform = `translate(0, ${sig}px)`;
        }
      }
      still = changed ? 0 : still + 1;
      if (still < SETTLE_FRAMES || drag.current || typing.current) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      still = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    wakeRef.current = wake;
    const ac = new AbortController();
    const o = { passive: true, capture: true, signal: ac.signal } as const;
    window.addEventListener('scroll', wake, o);
    window.addEventListener('resize', wake, o);
    window.addEventListener('pointermove', wake, o);
    window.addEventListener('pointerdown', wake, o);
    window.addEventListener('keydown', wake, o);
    document.addEventListener('visibilitychange', wake, { signal: ac.signal });
    wake();
    return () => {
      ac.abort();
      cancelAnimationFrame(raf);
      wakeRef.current = () => undefined;
    };
  }, [current, selEl]);

  // ---------- pointer, wheel, keyboard ----------
  useEffect(() => {
    const ac = new AbortController();
    const opts = { capture: true, signal: ac.signal } as const;
    const inUi = (t: EventTarget | null) => t instanceof Element && Boolean(t.closest('[data-ed-ui]'));
    const inPage = (t: EventTarget | null) => t instanceof Element && Boolean(t.closest('.inv-root'));

    const tag = (text: string) => {
      if (tagRef.current) tagRef.current.textContent = text;
    };
    const commit = (key: string, patch: SiteEdit) => post({ type: 'site-edit', key, patch });

    const begin = (mode: Mode, el: HTMLElement, x: number, y: number): Drag => {
      const box = boxOf(el);
      const r = box.getBoundingClientRect();
      const start = current(el.dataset.e!);
      return { mode, el, box, img: imgOf(el), key: el.dataset.e!, x0: x, y0: y, cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height, start, moved: false, out: {} };
    };

    const applyZoom = (d: Drag, z: number) => {
      if (!d.img) return;
      const fx = d.out.fx ?? d.start.fx ?? 50;
      const fy = d.out.fy ?? d.start.fy ?? 50;
      d.out.zoom = round(clamp(z, 1, 4), 100);
      setStyle(d.img, 'transform', `scale(${d.out.zoom})`);
      setStyle(d.img, 'transform-origin', `${fx}% ${fy}%`);
    };
    const applyScale = (d: Drag, s: number) => {
      const v = round(clamp(s, 0.2, 4), 100);
      d.out = { s: v };
      setStyle(d.box, 'scale', String(v));
      tag(`${Math.round(v * 100)}%`);
    };
    /** Photos: pinch / wheel zoom the image except in Move mode, where they resize the frame. */
    const zoomsImage = (el: HTMLElement) => isPhoto(el) && pmode.current !== 'move';

    const down = { current: null as { x: number; y: number; el: HTMLElement | null; section: HTMLElement | null } | null };
    const onDown = (e: PointerEvent) => {
      if (!inPage(e.target) && !inUi(e.target)) return;
      // Keys (arrows, delete, undo) reach the canvas once it is pressed.
      window.focus();
      const t = e.target as Element;
      if (typing.current && !t.closest('.ed-typing')) finishTyping(true);
      if (t.closest('.ed-typing')) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Second finger on the selection: pinch to resize / zoom.
      if (pointers.current.size === 2 && drag.current) {
        const [a, b] = [...pointers.current.values()];
        const d = drag.current;
        d.mode = 'pinch';
        d.dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        d.moved = true;
        return;
      }

      const handle = t.closest<HTMLElement>('[data-h]');
      if (handle) {
        const el = selEl();
        if (!el) return;
        e.preventDefault();
        const h = handle.dataset.h!;
        const mode: Mode = h === 'rot' ? 'rotate' : h.length === 1 ? 'crop' : zoomsImage(el) ? 'zoom' : 'scale';
        drag.current = begin(mode, el, e.clientX, e.clientY);
        if (mode === 'crop') drag.current.edge = h as Edge;
        drag.current.moved = true;
        handle.setPointerCapture?.(e.pointerId);
        return;
      }
      if (inUi(t)) return;
      if (e.button !== 0) return;

      const el = t.closest<HTMLElement>('[data-e]');
      const touch = e.pointerType !== 'mouse';
      if (el && (!touch || el.dataset.e === sel.current)) {
        e.preventDefault();
        // Alt-drag on a photo flips between moving it and sliding the image inside.
        const photo = isPhoto(el);
        const slide = photo && (pmode.current === 'move' ? e.altKey : !e.altKey);
        drag.current = begin(slide ? 'pan' : 'move', el, e.clientX, e.clientY);
      } else {
        drag.current = null;
      }
      down.current = { x: e.clientX, y: e.clientY, el, section: t.closest<HTMLElement>('[data-section]') };
    };

    const onMove = (e: PointerEvent) => {
      if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const d = drag.current;
      if (!d) {
        if (e.pointerType === 'mouse' && inPage(e.target)) {
          const t = e.target as Element;
          hover.current = { el: t.closest<HTMLElement>('[data-e]'), section: t.closest<HTMLElement>('[data-section]') };
        } else if (!inUi(e.target)) hover.current = { el: null, section: hover.current.section };
        return;
      }
      const dx = e.clientX - d.x0;
      const dy = e.clientY - d.y0;
      if (!d.moved && Math.hypot(dx, dy) < 4) return;
      d.moved = true;
      if (d.mode === 'move') {
        let x = (d.start.x ?? 0) + dx;
        let y = (d.start.y ?? 0) + dy;
        // Snap the centre to the section's middle, and back to the original place.
        const sec = d.el.closest<HTMLElement>('[data-section]')?.getBoundingClientRect();
        const mid = sec ? sec.left + sec.width / 2 : window.innerWidth / 2;
        const cx = d.cx + dx;
        let guide = false;
        if (Math.abs(cx - mid) < SNAP) {
          x += mid - cx;
          guide = true;
        }
        if (Math.abs(y) < SNAP) y = 0;
        if (guideRef.current) {
          guideRef.current.style.display = guide ? 'block' : 'none';
          guideRef.current.style.transform = `translateX(${mid}px)`;
        }
        d.out = { x: round(x), y: round(y) };
        setStyle(d.box, 'translate', `${d.out.x}px ${d.out.y}px`);
      } else if (d.mode === 'pan' && d.img) {
        const img = d.img;
        const bw = img.offsetWidth || 1;
        const bh = img.offsetHeight || 1;
        const nw = img.naturalWidth || bw;
        const nh = img.naturalHeight || bh;
        const z = d.start.zoom ?? 1;
        const cover = Math.max(bw / nw, bh / nh);
        // How far the image reaches past the frame; a small floor keeps a fitted photo nudgeable.
        const ox = Math.max(nw * cover * z - bw, z > 1 ? 1 : 0);
        const oy = Math.max(nh * cover * z - bh, z > 1 ? 1 : 0);
        const flip = d.start.flip ? -1 : 1;
        const fx = clamp((d.start.fx ?? 50) - (ox > 1 ? ((dx * flip) / ox) * 100 : 0), 0, 100);
        const fy = clamp((d.start.fy ?? 50) - (oy > 1 ? (dy / oy) * 100 : 0), 0, 100);
        d.out = { fx: round(fx, 10), fy: round(fy, 10) };
        setStyle(img, 'object-position', `${d.out.fx}% ${d.out.fy}%`);
        if (z > 1) setStyle(img, 'transform-origin', `${d.out.fx}% ${d.out.fy}%`);
        if (ox <= 1 && oy <= 1) tag('This photo already fits: zoom in to slide it');
      } else if (d.mode === 'crop' && d.edge) {
        const s = d.start;
        const cur = { cT: s.cT ?? 0, cR: s.cR ?? 0, cB: s.cB ?? 0, cL: s.cL ?? 0 };
        if (d.edge === 'n') cur.cT = clamp(cur.cT + (dy / d.h) * 100, 0, Math.min(45, 90 - cur.cB));
        if (d.edge === 's') cur.cB = clamp(cur.cB - (dy / d.h) * 100, 0, Math.min(45, 90 - cur.cT));
        if (d.edge === 'w') cur.cL = clamp(cur.cL + (dx / d.w) * 100, 0, Math.min(45, 90 - cur.cR));
        if (d.edge === 'e') cur.cR = clamp(cur.cR - (dx / d.w) * 100, 0, Math.min(45, 90 - cur.cL));
        d.out = { cT: round(cur.cT, 10), cR: round(cur.cR, 10), cB: round(cur.cB, 10), cL: round(cur.cL, 10) };
        setStyle(d.box, 'clip-path', siteEditClip({ ...s, ...d.out }) || 'none');
      } else if (d.mode === 'scale' || d.mode === 'zoom') {
        const r0 = Math.hypot(d.x0 - d.cx, d.y0 - d.cy) || 1;
        const r1 = Math.hypot(e.clientX - d.cx, e.clientY - d.cy);
        if (d.mode === 'scale') applyScale(d, (d.start.s ?? 1) * (r1 / r0));
        else applyZoom(d, (d.start.zoom ?? 1) * (r1 / r0));
      } else if (d.mode === 'rotate') {
        const a0 = Math.atan2(d.y0 - d.cy, d.x0 - d.cx);
        const a1 = Math.atan2(e.clientY - d.cy, e.clientX - d.cx);
        let r = (d.start.r ?? 0) + ((a1 - a0) * 180) / Math.PI;
        r = ((((r + 180) % 360) + 360) % 360) - 180;
        for (const snap of [-90, -45, 0, 45, 90]) if (Math.abs(r - snap) < 3) r = snap;
        d.out = { r: round(r) };
        setStyle(d.box, 'rotate', `${d.out.r}deg`);
        tag(`${d.out.r}°`);
      } else if (d.mode === 'pinch' && pointers.current.size >= 2 && d.dist) {
        const [a, b] = [...pointers.current.values()];
        const ratio = Math.hypot(a!.x - b!.x, a!.y - b!.y) / d.dist;
        if (zoomsImage(d.el)) applyZoom(d, (d.start.zoom ?? 1) * ratio);
        else applyScale(d, (d.start.s ?? 1) * ratio);
      }
    };

    const onUp = (e: PointerEvent) => {
      pointers.current.delete(e.pointerId);
      if (pointers.current.size > 0 && drag.current?.mode === 'pinch') return;
      const d = drag.current;
      drag.current = null;
      if (guideRef.current) guideRef.current.style.display = 'none';
      if (d?.moved) {
        if (Object.keys(d.out).length) commit(d.key, d.out);
        tag(hintFor(d.el, pmode.current));
        down.current = null;
        return;
      }
      const dn = down.current;
      down.current = null;
      if (!dn || Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 8) return;
      // A tap: pick the element, else its section.
      if (dn.el) {
        if (dn.el.dataset.e !== sel.current) post({ type: 'site-select', sel: selectionOf(dn.el), section: selectionOf(dn.el).section });
        // Phones: a second tap on the selected text starts typing (double-tap zooms on some phones).
        else if (e.pointerType !== 'mouse' && !isPhoto(dn.el)) startTyping(dn.el);
      } else post({ type: 'site-select', sel: null, section: dn.section?.dataset.section ?? null });
    };

    // Links, buttons and forms stay still while editing (Preview mode makes them work again).
    const block = (e: Event) => {
      if (inUi(e.target) || (e.target instanceof Element && e.target.closest('.ed-typing'))) return;
      if (inPage(e.target)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onDbl = (e: MouseEvent) => {
      const el = (e.target as Element).closest?.<HTMLElement>('[data-e]');
      if (!el || !inPage(el)) return;
      e.preventDefault();
      if (isPhoto(el)) return;
      if (el.dataset.e !== sel.current) post({ type: 'site-select', sel: selectionOf(el), section: selectionOf(el).section });
      startTyping(el);
    };

    let wheelT: ReturnType<typeof setTimeout> | null = null;
    let wheelDrag: Drag | null = null;
    const onWheel = (e: WheelEvent) => {
      const el = selEl();
      if (!el || !(e.target instanceof Node) || !boxOf(el).contains(e.target)) return;
      const image = zoomsImage(el);
      // Photos (Adjust / Crop) zoom on plain scroll; everything else resizes on pinch / ctrl+scroll only.
      if (!image && !e.ctrlKey) return;
      e.preventDefault();
      wheelDrag ??= begin(image ? 'zoom' : 'scale', el, 0, 0);
      wheelDrag.moved = true;
      const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      if (image) applyZoom(wheelDrag, (wheelDrag.out.zoom ?? wheelDrag.start.zoom ?? 1) * f);
      else applyScale(wheelDrag, (wheelDrag.out.s ?? wheelDrag.start.s ?? 1) * f);
      if (wheelT) clearTimeout(wheelT);
      wheelT = setTimeout(() => {
        if (wheelDrag && Object.keys(wheelDrag.out).length) commit(wheelDrag.key, wheelDrag.out);
        wheelDrag = null;
      }, 220);
    };

    const onKey = (e: KeyboardEvent) => {
      if (typing.current) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        post({ type: 'site-key', key: e.shiftKey ? 'redo' : 'undo' });
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        post({ type: 'site-key', key: 'redo' });
        return;
      }
      const el = selEl();
      if (e.key === 'Escape') {
        post({ type: 'site-select', sel: null, section: null });
        return;
      }
      if (!el) return;
      const key = el.dataset.e!;
      if (e.key === 'Enter' && !isPhoto(el)) {
        e.preventDefault();
        startTyping(el);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        commit(key, { hidden: !current(key).hidden });
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const base = nudge.current.patch ?? { x: current(key).x ?? 0, y: current(key).y ?? 0 };
        const p = { x: base.x ?? 0, y: base.y ?? 0 };
        if (e.key === 'ArrowLeft') p.x -= step;
        if (e.key === 'ArrowRight') p.x += step;
        if (e.key === 'ArrowUp') p.y -= step;
        if (e.key === 'ArrowDown') p.y += step;
        nudge.current.patch = p;
        setStyle(boxOf(el), 'translate', `${p.x}px ${p.y}px`);
        if (nudge.current.t) clearTimeout(nudge.current.t);
        nudge.current.t = setTimeout(() => {
          if (nudge.current.patch) commit(key, nudge.current.patch);
          nudge.current = { t: null, patch: null };
        }, 350);
      }
    };

    window.addEventListener('pointerdown', onDown, opts);
    window.addEventListener('pointermove', onMove, { ...opts, passive: true });
    window.addEventListener('pointerup', onUp, opts);
    window.addEventListener('pointercancel', onUp, opts);
    window.addEventListener('click', block, opts);
    window.addEventListener('submit', block, opts);
    window.addEventListener('mousedown', (e) => !typing.current && inPage(e.target) && e.preventDefault(), opts);
    window.addEventListener('dragstart', (e) => inPage(e.target) && e.preventDefault(), opts);
    window.addEventListener('dblclick', onDbl, opts);
    window.addEventListener('wheel', onWheel, { ...opts, passive: false });
    window.addEventListener('keydown', onKey, opts);
    return () => {
      ac.abort();
      finishTyping(true);
      if (wheelT) clearTimeout(wheelT);
    };
  }, [current, finishTyping, startTyping, selEl]);

  // Selection hint.
  useEffect(() => {
    if (tagRef.current) tagRef.current.textContent = hintFor(findEl(selKey), photoMode);
  }, [selKey, photoMode]);

  const chipSection = chipId ? doc.sections.find((s) => s.id === chipId) : undefined;
  const idx = chipSection ? doc.sections.indexOf(chipSection) : -1;
  const act = (action: SectionAction) => chipId && post({ type: 'site-section', id: chipId, action });

  return (
    <div data-ed-ui="" className="ed-layer" aria-hidden>
      <style>{EDITOR_CSS}</style>
      <div ref={hoverRef} className="ed-hover" />
      <div ref={secRef} className="ed-sec" />
      <div ref={guideRef} className="ed-guide" />
      <div ref={boxRef} className="ed-box">
        {(['nw', 'ne', 'sw', 'se'] as const).map((h) => (
          <span key={h} data-h={h} className={`ed-h ed-${h}`} />
        ))}
        {(['n', 'e', 's', 'w'] as const).map((h) => (
          <span key={h} data-h={h} className={`ed-edge ed-${h}`} />
        ))}
        <span data-h="rot" className="ed-rot" title="Rotate" />
        <span ref={tagRef} className="ed-tag" />
      </div>
      <div ref={chipRef} className="ed-chip">
        {chipSection && (
          <>
            <button type="button" className="ed-chip-name" onClick={() => act('edit')} title="Edit this section">
              {chipSection.title || SECTION_INFO[chipSection.type].label}
            </button>
            <button type="button" title="Move up" disabled={idx <= 0} onClick={() => act('up')}>
              <ArrowUp />
            </button>
            <button type="button" title="Move down" disabled={idx >= doc.sections.length - 1} onClick={() => act('down')}>
              <ArrowDown />
            </button>
            <button type="button" title={chipSection.hidden ? 'Show section' : 'Hide section'} onClick={() => act('hide')}>
              {chipSection.hidden ? <EyeOff /> : <Eye />}
            </button>
            {chipSection.type !== 'hero' && (
              <>
                <button type="button" title="Duplicate" onClick={() => act('duplicate')}>
                  <Copy />
                </button>
                <button type="button" title="Delete section" onClick={() => act('delete')}>
                  <Trash2 />
                </button>
              </>
            )}
            <button type="button" title="Add a section below" onClick={() => act('add')}>
              <Plus />
            </button>
            <button type="button" title="Section settings" onClick={() => act('edit')}>
              <Settings2 />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** Selection colour on the canvas, the same in the card editor. Fixed, as it sits on the host's design. */
const ACCENT = '#0086BF';
const EDITOR_CSS = `
.inv-editing [data-e]{cursor:pointer}
.inv-editing [data-ed-sel]{cursor:move;touch-action:none;user-select:none;-webkit-user-select:none}
.inv-editing img{-webkit-user-drag:none}
.ed-layer{position:fixed;inset:0;pointer-events:none;z-index:2147483000;font:500 12px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif}
.ed-hover,.ed-box,.ed-sec{position:absolute;left:0;top:0;display:none;box-sizing:border-box;will-change:transform}
.ed-hover{border:1.5px dashed ${ACCENT};border-radius:6px;opacity:.8}
.ed-sec{border:2px solid ${ACCENT};box-shadow:inset 0 0 0 9999px rgb(0 134 191/.05)}
.ed-box{border:2px solid ${ACCENT};border-radius:4px}
.ed-box[data-mode="adjust"]{border-style:dashed}
.ed-box[data-mode="crop"]{border-color:#fff;outline:1px solid rgb(0 0 0/.5);box-shadow:0 0 0 9999px rgb(0 0 0/.35)}
.ed-h,.ed-edge{position:absolute;background:#fff;border:2px solid ${ACCENT};pointer-events:auto;touch-action:none}
.ed-h{width:14px;height:14px;border-radius:50%}
.ed-h::after,.ed-edge::after{content:"";position:absolute;inset:-10px}
.ed-nw{left:-8px;top:-8px;cursor:nwse-resize}.ed-se{right:-8px;bottom:-8px;cursor:nwse-resize}
.ed-ne{right:-8px;top:-8px;cursor:nesw-resize}.ed-sw{left:-8px;bottom:-8px;cursor:nesw-resize}
.ed-edge{display:none;border-radius:4px;border-color:#17151F}
.ed-n,.ed-s{left:50%;width:34px;height:8px;margin-left:-17px;cursor:ns-resize}.ed-n{top:-5px}.ed-s{bottom:-5px}
.ed-e,.ed-w{top:50%;width:8px;height:34px;margin-top:-17px;cursor:ew-resize}.ed-e{right:-5px}.ed-w{left:-5px}
.ed-box[data-mode="crop"] .ed-edge{display:block}
.ed-box[data-mode="crop"] .ed-h,.ed-box[data-mode="crop"] .ed-rot,.ed-box[data-mode="adjust"] .ed-rot{display:none}
.ed-rot{position:absolute;left:50%;top:-30px;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:${ACCENT};border:2px solid #fff;pointer-events:auto;cursor:grab;touch-action:none}
.ed-rot::before{content:"";position:absolute;left:50%;top:14px;width:2px;height:12px;margin-left:-1px;background:${ACCENT}}
.ed-rot::after{content:"";position:absolute;inset:-10px}
.ed-tag{position:absolute;left:0;top:calc(100% + 8px);white-space:nowrap;background:${ACCENT};color:#fff;padding:3px 7px;border-radius:6px}
.ed-tag:empty{display:none}
.ed-guide{position:absolute;left:0;top:0;bottom:0;width:0;border-left:1px dashed #FF3D8B;display:none}
.ed-chip{position:absolute;left:8px;top:0;display:none;align-items:center;gap:2px;padding:3px;background:#17151F;color:#fff;border-radius:10px;pointer-events:auto;max-width:calc(100% - 16px);overflow-x:auto;scrollbar-width:none}
.ed-chip button{display:grid;place-items:center;min-width:30px;height:30px;padding:0 6px;border:0;border-radius:7px;background:transparent;color:inherit;cursor:pointer;font:inherit}
.ed-chip button:hover:not(:disabled){background:rgb(255 255 255/.14)}
.ed-chip button:disabled{opacity:.35;cursor:default}
.ed-chip svg{width:16px;height:16px}
.ed-chip .ed-chip-name{max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;display:block;line-height:30px}
.ed-typing{position:fixed;z-index:2147483001;outline:2px solid ${ACCENT};outline-offset:3px;border-radius:2px;white-space:pre-wrap;word-break:break-word;background:rgb(255 255 255/.06);cursor:text;caret-color:${ACCENT};padding:0;margin:0}
@media (pointer:coarse){
.ed-h{width:22px;height:22px}.ed-nw{left:-12px;top:-12px}.ed-se{right:-12px;bottom:-12px}.ed-ne{right:-12px;top:-12px}.ed-sw{left:-12px;bottom:-12px}
.ed-rot{width:24px;height:24px;margin-left:-12px;top:-40px}.ed-rot::before{top:20px}
.ed-n,.ed-s{width:44px;height:12px;margin-left:-22px}.ed-e,.ed-w{width:12px;height:44px;margin-top:-22px}
.ed-chip button{min-width:36px;height:36px}
}
`;
