/**
 * Draws every website design's cover scene (sky, far, mid, near: the art the invitation page
 * opens on) as a still JPEG in public/og-scenes/<design>.jpg, for the link-preview picture
 * (src/app/og/invite/[slug]/route.tsx).
 *
 * Done at build time because App Router code may not import react-dom/server, and the art depends
 * only on the design. Scene loops are CSS animations, so the static markup is their first frame.
 * Runs before `next build` (prebuild); `npm run og:scenes -w @cardai/web` redraws them by hand.
 */
import React from 'react';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSiteDesign, PAINT_LAYERS, SITE_DESIGN_IDS } from '@cardai/shared';
import { SceneLayer } from '@cardai/templates/scenes';
import { renderToStaticMarkup } from 'react-dom/server';
import sharp, { type OverlayOptions } from 'sharp';
import { OG_SCENE } from '../src/app/og/invite/[slug]/scene-size';

// The templates package is compiled with the classic JSX runtime under tsx.
(globalThis as { React?: typeof React }).React = React;

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../public/og-scenes');
const { w, h } = OG_SCENE;

async function draw(id: string): Promise<void> {
  const design = getSiteDesign(id)!;
  const layers: OverlayOptions[] = [];
  for (const layer of PAINT_LAYERS) {
    const painted = design.paint[`hero.${layer}`];
    if (painted) {
      // Painted WebP layer: cover the box, anchored to the bottom like the website.
      const r = await fetch(painted);
      if (r.ok) layers.push({ input: await sharp(Buffer.from(await r.arrayBuffer())).resize(w, h, { fit: 'cover', position: 'bottom' }).png().toBuffer() });
      continue;
    }
    // Nested in a fixed-size root so the rasteriser knows the box (the layer itself fills 100%).
    const inner = renderToStaticMarkup(<SceneLayer design={design} layer={layer} lite />);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${inner}</svg>`;
    layers.push({ input: await sharp(Buffer.from(svg)).png().toBuffer() });
  }
  await sharp({ create: { width: w, height: h, channels: 3, background: design.scene.colors.skyBottom } })
    .composite(layers)
    .jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toFile(join(OUT, `${id}.jpg`));
}

mkdirSync(OUT, { recursive: true });
const started = Date.now();
let failed = 0;
for (const id of SITE_DESIGN_IDS) {
  try {
    await draw(id);
  } catch (err) {
    failed++;
    console.warn(`og-scenes: ${id} failed`, err);
  }
}
console.log(`og-scenes: ${SITE_DESIGN_IDS.length - failed}/${SITE_DESIGN_IDS.length} scenes in ${((Date.now() - started) / 1000).toFixed(1)}s`);
