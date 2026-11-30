'use client';

import { siteEditsCss, type SiteEdit } from '@cardai/shared';
import { createContext, useContext, useMemo, type CSSProperties, type ElementType, type ReactNode } from 'react';

/**
 * On-page edits on the guest page: every editable word / photo carries a `data-e` key; the
 * host's moves, sizes and colours arrive as one generated stylesheet (no per-element work at
 * runtime), and their own words replace the invitation's text where they typed some.
 */
interface EditsValue {
  edits: Record<string, SiteEdit>;
  /** Media asset id → URL, for photos the host swapped on the page. */
  assets: Record<string, string>;
  /** Own words apply to the invitation's main language only (not the alternate one). */
  texts: boolean;
}

const EditsCtx = createContext<EditsValue>({ edits: {}, assets: {}, texts: true });

export function EditsProvider({ edits, assets, texts, children }: { edits: Record<string, SiteEdit> | undefined; assets: Record<string, string>; texts: boolean; children: ReactNode }) {
  const value = useMemo(() => ({ edits: edits ?? {}, assets, texts }), [edits, assets, texts]);
  const css = useMemo(() => siteEditsCss(edits), [edits]);
  return (
    <EditsCtx.Provider value={value}>
      {css && <style>{css}</style>}
      {children}
    </EditsCtx.Provider>
  );
}

/** The host's own words for `key`, else `fallback`. */
export function useEditText(key: string, fallback: string): string {
  const { edits, texts } = useContext(EditsCtx);
  const own = texts ? edits[key]?.text : undefined;
  return own?.trim() ? own : fallback;
}

/** The photo for `key`: the one the host swapped in on the page, else `src`. */
export function useEditSrc(key: string | undefined, src: string): string;
export function useEditSrc(key: string | undefined, src: string | undefined): string | undefined;
export function useEditSrc(key: string | undefined, src: string | undefined): string | undefined {
  const { edits, assets } = useContext(EditsCtx);
  const id = key ? edits[key]?.asset : undefined;
  return (id && assets[id]) || src;
}

type EProps = {
  /** Edit key: `<sectionId>.<part>`. */
  k: string;
  as?: ElementType;
  /** The element's words; the host's own replace them. Without it, children render as-is. */
  text?: string;
  /** How to draw the words (e.g. letter-by-letter entrance). */
  render?: (text: string) => ReactNode;
  className?: string;
  style?: CSSProperties;
  id?: string;
  children?: ReactNode;
};

/** An editable text on the page. */
export function E({ k, as: Tag = 'span', text, render, children, style, ...rest }: EProps) {
  const own = useEditText(k, text ?? '');
  const value = text !== undefined ? own : undefined;
  const multi = value?.includes('\n');
  return (
    <Tag data-e={k} data-ek="text" style={multi ? { whiteSpace: 'pre-line', ...style } : style} {...rest}>
      {value !== undefined ? (render ? render(value) : value) : children}
    </Tag>
  );
}

/**
 * An editable photo in its own clipping frame (so zoom never spills out). `className` sizes and
 * shapes the frame; the image always covers it.
 */
export function EImg({ k, src: designSrc, alt = '', className = '', imgClassName = '', eager = false, style }: { k: string; src: string; alt?: string; className?: string; imgClassName?: string; eager?: boolean; style?: CSSProperties }) {
  const src = useEditSrc(k, designSrc);
  return (
    <span data-e={k} data-ek="photo" className={`block overflow-hidden ${className}`} style={style}>
      {/* eslint-disable-next-line @next/next/no-img-element -- host photo on our storage */}
      <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" className={`size-full object-cover ${imgClassName}`} />
    </span>
  );
}
