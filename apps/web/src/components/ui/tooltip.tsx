'use client';

import { cloneElement, isValidElement, useEffect, type ReactElement } from 'react';

/**
 * Global tooltips: one layer for the whole app, on desktop and on phones.
 *
 * What gets a tooltip (nearest match to the pointer wins):
 *  - `data-tip="Label"`, or a plain `title="…"` (adopted so the browser's own tooltip never shows).
 *  - Icon-only controls (buttons, links, tabs, menu items, switches…) with no visible text: the
 *    label comes from aria-label, aria-labelledby, `.sr-only` text, or (buttons only) an inner
 *    image's alt / svg <title>. So `aria-label` alone is enough on an icon button.
 *  - Text cut off by `.truncate` (or anything marked `data-tip-overflow`): shows the full text,
 *    only while it is actually cut off.
 * Opt out on an element or a whole subtree with `data-notip` (or `data-tip=""` on one element).
 *
 * Options: `data-tip-kbd="Ctrl+Z"` (shortcut hint), `data-tip-side="top|bottom|left|right"`,
 * `data-tip-delay="150"` (ms). Side and delay are inherited from the nearest ancestor that sets
 * them, so a whole rail can opt in once (e.g. the dashboard sidebar sets side="right").
 *
 * Input:
 *  - Mouse/pen: hover (short delay, then instant while moving along a toolbar).
 *  - Keyboard: focus-visible.
 *  - Touch: long-press (~0.45s), the native Android pattern. The press shows the tip instead of
 *    activating the control (the click that follows is swallowed), and the tip fades 1.5s after
 *    the finger lifts. A normal tap or a scroll never shows anything.
 *
 * Delegated listeners + one fixed element positioned imperatively: hovering costs no React renders.
 */

type Side = 'top' | 'bottom' | 'left' | 'right';

/** Props helper: `<button {...tip('Undo', 'Ctrl+Z')}>` (also sets aria-label). */
export function tip(label: string, kbd?: string, side?: Side) {
  return { 'data-tip': label, 'aria-label': label, ...(kbd ? { 'data-tip-kbd': kbd } : {}), ...(side ? { 'data-tip-side': side } : {}) } as const;
}

/** Wrapper form for elements you'd rather not spread props onto. */
export function Tooltip({ content, kbd, side, children }: { content: string; kbd?: string; side?: Side; children: ReactElement<Record<string, unknown>> }) {
  if (!isValidElement(children)) return children;
  return cloneElement(children, { 'data-tip': content, ...(kbd ? { 'data-tip-kbd': kbd } : {}), ...(side ? { 'data-tip-side': side } : {}) });
}

const SHOW_DELAY = 380;
/** After one tooltip, moving to a neighbour shows the next instantly (like native toolbars). */
const WARM_WINDOW = 450;
const GAP = 10;
const LONG_PRESS = 450;
const TOUCH_LINGER = 1500;
/** A finger that drifts further than this is scrolling, not pressing. */
const TOUCH_SLOP = 10;

const CONTROL = 'button, a[href], summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"]';
const CANDIDATE = `[data-tip], [title]:not(iframe), [data-tip-overflow], .truncate, ${CONTROL}`;

/** Reads a data-* option from the element or its nearest ancestor that sets it. */
function inherited(t: HTMLElement, key: 'tipSide' | 'tipDelay'): string | undefined {
  const attr = key === 'tipSide' ? 'data-tip-side' : 'data-tip-delay';
  return t.closest<HTMLElement>(`[${attr}]`)?.dataset[key];
}

/** True when the control shows text a sighted user can already read (sr-only text doesn't count). */
function hasVisibleText(c: HTMLElement) {
  const walker = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeValue?.trim() && !n.parentElement?.closest('.sr-only, svg')) return true;
  }
  return false;
}

/** Accessible name of an icon-only control, or null when it has visible text / no name. */
function controlLabel(c: HTMLElement): string | null {
  if (hasVisibleText(c)) return null;
  const aria = c.getAttribute('aria-label')?.trim();
  if (aria) return aria;
  const by = c.getAttribute('aria-labelledby');
  if (by) {
    const text = by
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
      .filter(Boolean)
      .join(' ');
    if (text) return text;
  }
  const sr = c.querySelector('.sr-only')?.textContent?.trim();
  if (sr) return sr;
  // Image/thumbnail buttons (photo pickers, stickers, swatches). Links are skipped: image links are
  // gallery cards, which already have a caption beside them.
  if (!(c instanceof HTMLAnchorElement)) {
    const alt = c.querySelector('img[alt]')?.getAttribute('alt')?.trim() || c.querySelector('svg > title')?.textContent?.trim();
    if (alt) return alt;
  }
  return null;
}

/** Full text of a cut-off element while it is actually cut off. */
function overflowLabel(t: HTMLElement): string | null {
  if (t.scrollWidth <= t.clientWidth + 1 && t.scrollHeight <= t.clientHeight + 1) return null;
  return t.textContent?.trim() || null;
}

/** Plain `title="…"` moves to data-tip so the browser's own tooltip never shows. */
function adopt(t: HTMLElement) {
  const title = t.getAttribute('title');
  if (title === null || t instanceof HTMLIFrameElement) return;
  t.removeAttribute('title');
  if (!title.trim()) return;
  t.dataset.tip = title;
  // A title on a disabled control usually explains why it is disabled: keep showing it.
  t.dataset.tipDisabled = '1';
  // An icon-only control named only by its title keeps that name for screen readers.
  if (!t.hasAttribute('aria-label') && !t.hasAttribute('aria-labelledby') && !t.textContent?.trim()) t.setAttribute('aria-label', title);
}

/** Label for one candidate element, or null if it doesn't want a tooltip. */
function labelOf(t: HTMLElement): string | null {
  if (t.title) adopt(t);
  if (t.dataset.tip !== undefined) return t.dataset.tip.trim() || null;
  if (t.matches(CONTROL)) return controlLabel(t);
  return overflowLabel(t);
}

/** Nearest element under `n` that wants a tooltip (walking up past ones that don't). */
function find(n: EventTarget | null): HTMLElement | null {
  if (!(n instanceof Element)) return null;
  let t = n.closest(CANDIDATE);
  for (let hops = 0; t && hops < 6; hops++) {
    if (!(t instanceof HTMLElement) || t.closest('[data-notip]')) return null;
    if (labelOf(t)) return t;
    // A control with visible text answers for everything inside it.
    if (t.matches(CONTROL) && t.dataset.tip === undefined) return null;
    t = t.parentElement?.closest(CANDIDATE) ?? null;
  }
  return null;
}

export function TooltipLayer() {
  useEffect(() => {
    const el = document.createElement('div');
    el.className = 'tip-layer';
    el.setAttribute('role', 'tooltip');
    el.id = 'app-tooltip';
    document.body.appendChild(el);

    let target: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastHide = 0;
    // Touch state.
    let press: { x: number; y: number; id: number } | null = null;
    let pressShown = false;
    let swallowClick = false;

    const position = (t: HTMLElement, touch: boolean) => {
      const r = t.getBoundingClientRect();
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let side = (inherited(t, 'tipSide') as Side | undefined) ?? 'bottom';
      // A finger covers the control and what's below it: go above.
      if (touch && side === 'bottom') side = 'top';
      // Flip when there isn't room.
      if (side === 'bottom' && r.bottom + GAP + h > vh) side = 'top';
      else if (side === 'top' && r.top - GAP - h < 0) side = 'bottom';
      else if (side === 'right' && r.right + GAP + w > vw) side = 'left';
      else if (side === 'left' && r.left - GAP - w < 0) side = 'right';
      let x = side === 'left' ? r.left - GAP - w : side === 'right' ? r.right + GAP : r.left + r.width / 2 - w / 2;
      let y = side === 'top' ? r.top - GAP - h : side === 'bottom' ? r.bottom + GAP : r.top + r.height / 2 - h / 2;
      x = Math.max(6, Math.min(vw - w - 6, x));
      y = Math.max(6, Math.min(vh - h - 6, y));
      // Arrow stays aimed at the target's centre even when the bubble is clamped to the viewport.
      const vertical = side === 'top' || side === 'bottom';
      const arrow = vertical ? r.left + r.width / 2 - x : r.top + r.height / 2 - y;
      const span = vertical ? w : h;
      el.style.setProperty('--tip-arrow', `${Math.round(Math.max(8, Math.min(span - 8, arrow)))}px`);
      el.dataset.side = side;
      el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
    };

    const show = (t: HTMLElement, touch = false) => {
      const label = labelOf(t);
      if (!label) return false;
      const kbd = touch ? undefined : t.dataset.tipKbd; // no keyboard on a phone
      el.replaceChildren(document.createTextNode(label));
      if (kbd) {
        const k = document.createElement('kbd');
        k.textContent = kbd;
        el.appendChild(k);
      }
      // Native modal dialogs sit in the top layer: the bubble must live inside them to be seen.
      const host = t.closest('dialog[open]') ?? document.body;
      if (el.parentElement !== host) host.appendChild(el);
      el.dataset.open = '';
      position(t, touch);
      // Don't overwrite a describedby the control already uses (e.g. field hints).
      if (!t.hasAttribute('aria-describedby')) t.setAttribute('aria-describedby', 'app-tooltip');
      return true;
    };

    const hide = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (el.dataset.open !== undefined) lastHide = performance.now();
      delete el.dataset.open;
      if (target?.getAttribute('aria-describedby') === 'app-tooltip') target.removeAttribute('aria-describedby');
      target = null;
      pressShown = false;
    };

    const arm = (t: HTMLElement) => {
      if (t === target) return;
      hide();
      target = t;
      const warm = performance.now() - lastHide < WARM_WINDOW;
      const delay = Number(inherited(t, 'tipDelay') ?? SHOW_DELAY);
      timer = setTimeout(() => target === t && t.isConnected && show(t), warm ? 0 : delay);
    };

    const blocked = (t: HTMLElement) => (t as HTMLButtonElement).disabled && !t.dataset.tipDisabled;

    // ---- mouse / pen ----
    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const t = find(e.target);
      if (!t) return target && hide();
      if (blocked(t)) return;
      arm(t);
    };
    const onOut = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !target) return;
      if (find(e.relatedTarget) !== target) hide();
    };

    // ---- touch: long-press ----
    const onDown = (e: PointerEvent) => {
      swallowClick = false;
      hide();
      press = null;
      if (e.pointerType !== 'touch' || !e.isPrimary) return;
      const t = find(e.target);
      if (!t || blocked(t)) return;
      press = { x: e.clientX, y: e.clientY, id: e.pointerId };
      target = t;
      timer = setTimeout(() => {
        if (!press || target !== t || !t.isConnected) return;
        if (!show(t, true)) return;
        pressShown = true;
        swallowClick = true;
        navigator.vibrate?.(8);
      }, LONG_PRESS);
    };
    const onMove = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id || pressShown) return;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > TOUCH_SLOP) {
        press = null;
        hide();
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return;
      press = null;
      if (!pressShown) return hide();
      if (timer) clearTimeout(timer);
      timer = setTimeout(hide, TOUCH_LINGER);
    };
    // A long-press shows the label; it must not also fire the button.
    const onClick = (e: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    // Android fires contextmenu on long-press (and iOS a callout): the tip replaces it.
    const onContext = (e: Event) => {
      if (press && target && (e.target as Node | null) && target.contains(e.target as Node)) e.preventDefault();
    };

    // ---- keyboard ----
    const onFocus = (e: FocusEvent) => {
      const t = find(e.target);
      // Keyboard focus only (mouse clicks also focus buttons).
      if (t && (e.target as HTMLElement).matches(':focus-visible')) arm(t);
    };
    const onFocusOut = () => !pressShown && hide();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide();
    const onScroll = () => {
      press = null;
      hide();
    };

    document.addEventListener('pointerover', onOver, { passive: true });
    document.addEventListener('pointerout', onOut, { passive: true });
    document.addEventListener('pointerdown', onDown, { passive: true, capture: true });
    document.addEventListener('pointermove', onMove, { passive: true, capture: true });
    document.addEventListener('pointerup', onUp, { passive: true, capture: true });
    document.addEventListener('pointercancel', onScroll, { passive: true, capture: true });
    document.addEventListener('click', onClick, { capture: true });
    document.addEventListener('contextmenu', onContext, { capture: true });
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('blur', hide);
    return () => {
      hide();
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('pointerdown', onDown, { capture: true });
      document.removeEventListener('pointermove', onMove, { capture: true });
      document.removeEventListener('pointerup', onUp, { capture: true });
      document.removeEventListener('pointercancel', onScroll, { capture: true });
      document.removeEventListener('click', onClick, { capture: true });
      document.removeEventListener('contextmenu', onContext, { capture: true });
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('blur', hide);
      el.remove();
    };
  }, []);
  return null;
}
