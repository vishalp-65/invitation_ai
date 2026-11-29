'use client';

import { createContext, useContext } from 'react';

/** The page's music player (site-renderer), for layouts with their own play button. */
export interface SiteMusic {
  /** False when the page has no song (or it failed to load): hide play buttons. */
  available: boolean;
  playing: boolean;
  toggle: () => void;
}

const MusicContext = createContext<SiteMusic>({ available: false, playing: false, toggle: () => undefined });

export const MusicProvider = MusicContext.Provider;
export const useSiteMusic = () => useContext(MusicContext);
