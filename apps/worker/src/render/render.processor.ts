import { and, entitlements, eq, events, inArray, lt, renders, type RenderOutput } from '@cardai/db';
import { COMPOSITION_IDS, DESIGN_PRINT, isPreviewRender, PREVIEW_QUALITY, RENDER_QUALITY, VIDEO, type Feature, type RenderJobData } from '@cardai/shared';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import type { Job } from 'bullmq';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { WorkerContext } from '../context.js';
import type { Browser, RemotionRuntime } from '../remotion.js';
import { loadDesignProps, type DesignRenderProps } from './load-design.js';
import { loadSiteVideoProps } from './load-site-video.js';
import { loadStatusVideoProps } from './load-status-video.js';
import { buildPrintPdf, buildScreenPdf } from './pdf.js';

export function createRenderProcessor(ctx: WorkerContext, remotion: RemotionRuntime) {
  return async function process(job: Job<RenderJobData>): Promise<void> {
    const [render] = await ctx.db.select().from(renders).where(eq(renders.id, job.data.renderId));
    if (!render) return;
    if (render.status === 'completed') return; // idempotent on retries

    const log = ctx.log.child({ renderId: render.id, format: render.format });
    // Only a row still waiting or being worked on: deleting the invitation settles it as completed,
    // and that must not be undone here.
    const [claimed] = await ctx.db
      .update(renders)
      .set({ status: 'processing', progress: 1, error: null })
      .where(and(eq(renders.id, render.id), inArray(renders.status, ['queued', 'processing'])))
      .returning({ id: renders.id });
    if (!claimed) return;
    const dir = await mkdtemp(join(tmpdir(), 'cardai-'));
    let lastProgress = 0;
    const setProgress = async (p: number) => {
      const pct = Math.min(99, Math.round(p * 100));
      if (pct - lastProgress < 8) return; // throttle DB writes
      lastProgress = pct;
      await ctx.db.update(renders).set({ progress: pct }).where(eq(renders.id, render.id));
      await job.updateProgress(pct);
    };

    const finish = async (outputs: RenderOutput[]) => {
      const [saved] = await ctx.db
        .update(renders)
        .set({ status: 'completed', progress: 100, outputs, completedAt: new Date() })
        .where(and(eq(renders.id, render.id), eq(renders.status, 'processing')))
        .returning({ id: renders.id });
      // The row was settled meanwhile (the host deleted the invitation, or a stalled attempt was
      // marked failed): nothing records these files, so they go, and nobody is told it is done.
      if (!saved) {
        await Promise.allSettled(outputs.map((o) => ctx.storage.delete(o.key)));
        log.info({ deleted: await isDeleted(ctx, render.eventId) }, 'render settled elsewhere; outputs dropped');
        return;
      }
      await ctx.notifications.add('render.completed', { kind: 'render.completed', renderId: render.id });
      log.info({ outputs: outputs.length }, 'render completed');
      if (isPreviewRender(render)) void dropOlderPreviews(ctx, render).catch((err: unknown) => log.warn({ err }, 'preview cleanup failed'));
    };

    const prefix = `renders/${render.eventId}/${render.id}`;
    // Automatic in-app preview: half size, fast encode, tiled PREVIEW mark, cover page only.
    const preview = isPreviewRender(render);
    // Paid (watermark-free) files keep a minimal noyta.in mark; print files and white-label
    // (Site Royale, sold as "no branding") stay clean.
    const brandMark = !preview && !render.watermark && render.format !== 'print_pdf' && !(await hasFeature(ctx, render.eventId, 'website_royale'));
    const markProps = preview ? { watermark: true, preview: true } : { brandMark };

    /** One H.264 MP4 (card video or cinematic site video), uploaded; 1080p, or 540p for previews. */
    const renderMp4 = async (browser: Browser, serveUrl: string, id: string, props: Record<string, unknown>): Promise<RenderOutput> => {
      const inputProps = { ...props, ...markProps };
      const composition = await selectComposition({ serveUrl, id, inputProps, puppeteerInstance: browser });
      const file = join(dir, 'invite.mp4');
      await renderMedia({
        composition,
        serveUrl,
        codec: 'h264',
        outputLocation: file,
        inputProps,
        puppeteerInstance: browser,
        // Free and paid differ only by the watermark. Previews are already a half-size
        // composition (Remotion's scale below 1 was slower than full size).
        scale: 1,
        // Bitrate budget keeps the MP4 under WhatsApp's forwarding limit regardless of length.
        videoBitrate: `${preview ? PREVIEW_QUALITY.videoKbps : videoKbps(composition.durationInFrames / composition.fps)}k`,
        audioBitrate: preview ? `${PREVIEW_QUALITY.audioKbps}k` : '128k',
        // 'slow' took ~2x the time of 'medium' for no difference visible on a phone.
        x264Preset: preview ? PREVIEW_QUALITY.x264Preset : render.watermark ? 'faster' : 'medium',
        jpegQuality: preview ? PREVIEW_QUALITY.videoFrameQuality : RENDER_QUALITY.videoFrameQuality,
        concurrency: ctx.env.REMOTION_CONCURRENCY,
        // Remotion's default frame cache is half of system RAM, far too much inside a container.
        offthreadVideoCacheSizeInBytes: ctx.env.OFFTHREAD_VIDEO_CACHE_MB * 1024 * 1024,
        // Progress is cosmetic: a failed write must never reject unhandled (that kills the process).
        onProgress: ({ progress }) => void setProgress(progress).catch((err: unknown) => log.warn({ err }, 'progress update failed')),
      });
      return upload(ctx, file, `${prefix}/invite.mp4`, 'video/mp4');
    };

    try {
      if (render.format === 'status_video') {
        // Short "N days to go" clip for WhatsApp Status, in the website's design.
        const props = await loadStatusVideoProps(ctx, render.eventId, { watermark: render.watermark });
        const outputs = await remotion.withBrowser(async (browser, serveUrl) => [await renderMp4(browser, serveUrl, COMPOSITION_IDS.statusVideo, props)]);
        await finish(outputs);
        return;
      }
      if (render.format === 'site_video') {
        // Cinematic video from the website's design pack (painted scene, bands, music).
        const props = await loadSiteVideoProps(ctx, render.eventId, { watermark: render.watermark });
        const outputs = await remotion.withBrowser(async (browser, serveUrl) => [await renderMp4(browser, serveUrl, COMPOSITION_IDS.siteVideo, props)]);
        await finish(outputs);
        return;
      }

      // Every card is a layered design now (saved from the editor, or the template's own layout).
      const props = await loadDesignProps(ctx, render.eventId, {
        watermark: render.watermark || preview,
        withQr: render.format === 'print_pdf' || render.format === 'pdf',
        output: render.format === 'video' ? 'video' : 'image',
      });
      const outputs = await remotion.withBrowser(async (browser, serveUrl): Promise<RenderOutput[]> => {
        const outputs: RenderOutput[] = [];
        if (render.format === 'video') return [await renderMp4(browser, serveUrl, COMPOSITION_IDS.designVideo, props)];

        const print = render.format === 'print_pdf';
        const needsPdf = print || render.format === 'pdf';
        const compId = print ? COMPOSITION_IDS.designCardPrint : COMPOSITION_IDS.designCard;
        const base: DesignRenderProps = { ...props, ...markProps };
        // A preview only needs the cover (it is what the app shows); full files get every page.
        const pages = preview ? [0] : props.design.pages.map((_, i) => i);
        // Paid stills render at 2x; print is already 300+ DPI and stays lossless at 1x.
        // Previews: the composition is already half size (see previewSize in the templates).
        const stillScale = preview || print || render.watermark ? 1 : RENDER_QUALITY.stillScale;
        const jpegQuality = preview ? PREVIEW_QUALITY.stillJpegQuality : RENDER_QUALITY.stillJpegQuality;
        // Stills have fixed metadata (no calculateMetadata), so one lookup serves every page.
        const composition = await selectComposition({ serveUrl, id: compId, inputProps: base, puppeteerInstance: browser });
        const files: string[] = new Array(pages.length);
        const pageOutputs: RenderOutput[] = new Array(pages.length);
        let done = 0;

        // Pages render side by side in tabs of the shared Chrome (each renderStill opens its own),
        // and each page uploads while the next ones are still rendering.
        await mapLimit(pages, Math.max(1, Math.min(ctx.env.REMOTION_CONCURRENCY, 3)), async (i, slot) => {
          const pageProps: DesignRenderProps = { ...base, page: i };
          const file = join(dir, `page-${i + 1}.${print ? 'png' : 'jpg'}`);
          await renderStill({
            composition: { ...composition, props: pageProps },
            serveUrl,
            output: file,
            inputProps: pageProps,
            puppeteerInstance: browser,
            ...(print ? { imageFormat: 'png' as const } : { imageFormat: 'jpeg' as const, jpegQuality }),
            scale: stillScale,
          });
          files[slot] = file;
          if (render.format === 'image') pageOutputs[slot] = await upload(ctx, file, `${prefix}/page-${i + 1}.jpg`, 'image/jpeg');
          await setProgress(++done / (pages.length + 1)).catch((err: unknown) => log.warn({ err }, 'progress update failed'));
        });
        if (render.format === 'image') outputs.push(...pageOutputs);

        if (needsPdf) {
          // Pages stay on disk until now, so only the PDF build holds image bytes in memory.
          const images = await Promise.all(files.map((f) => readFile(f)));
          const pdf = print ? await buildPrintPdf(images, DESIGN_PRINT.bleedPx) : await buildScreenPdf(images, stillScale);
          images.length = 0;
          const key = `${prefix}/${print ? 'invite-print.pdf' : 'invite.pdf'}`;
          const put = await ctx.storage.put(key, pdf, 'application/pdf');
          outputs.push({ key: put.key, contentType: 'application/pdf', bytes: put.bytes });
        }
        return outputs;
      });

      await finish(outputs);
    } catch (err) {
      const final = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      log.error({ err, final }, 'render failed');
      // Only a row still being worked on: deleting the invitation settles it first.
      const [open] = await ctx.db
        .update(renders)
        .set({ status: final ? 'failed' : 'queued', error: final ? 'Rendering failed. Please try again.' : null })
        .where(and(eq(renders.id, render.id), eq(renders.status, 'processing')))
        .returning({ id: renders.id });
      if (open && final) await ctx.notifications.add('render.failed', { kind: 'render.failed', renderId: render.id });
      throw err;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  };
}

/**
 * Marks the row of a permanently failed job as failed. The processor already does this for its own
 * errors (then nothing matches here); it never runs for a job that stalled too often, which would
 * otherwise stay "processing" forever.
 */
export async function settleFailedRender(ctx: WorkerContext, job: Job<RenderJobData>): Promise<void> {
  if ((await job.getState()) !== 'failed') return; // a retry is still to come
  const [row] = await ctx.db
    .update(renders)
    .set({ status: 'failed', error: 'Rendering failed. Please try again.' })
    .where(and(eq(renders.id, job.data.renderId), inArray(renders.status, ['queued', 'processing'])))
    .returning({ id: renders.id });
  if (row) await ctx.notifications.add('render.failed', { kind: 'render.failed', renderId: row.id });
}

/**
 * Every edit makes a new preview; the ones before it can never be shown again (the app shows the
 * newest per format), so their rows and files go. Full files are kept: they may have been sent.
 */
async function dropOlderPreviews(ctx: WorkerContext, render: { id: string; eventId: string; format: string; createdAt: Date }): Promise<void> {
  const old = await ctx.db
    .delete(renders)
    .where(
      and(
        eq(renders.eventId, render.eventId),
        eq(renders.format, render.format as (typeof renders.$inferSelect)['format']),
        eq(renders.freeCounted, false),
        inArray(renders.status, ['completed', 'failed']),
        lt(renders.createdAt, render.createdAt),
      ),
    )
    .returning({ outputs: renders.outputs });
  await Promise.allSettled(old.flatMap((r) => r.outputs.map((o) => ctx.storage.delete(o.key))));
}

async function isDeleted(ctx: WorkerContext, eventId: string): Promise<boolean> {
  const [row] = await ctx.db.select({ deletedAt: events.deletedAt }).from(events).where(eq(events.id, eventId));
  return !row || row.deletedAt !== null;
}

/** Runs `fn` over `items` with at most `limit` at a time; `slot` is the item's index. */
async function mapLimit<T>(items: T[], limit: number, fn: (item: T, slot: number) => Promise<void>): Promise<void> {
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      const slot = next++;
      await fn(items[slot]!, slot);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
}

/** Bitrate budget that keeps the MP4 under WhatsApp's forwarding limit regardless of length. */
function videoKbps(seconds: number): number {
  return Math.max(RENDER_QUALITY.videoMinKbps, Math.min(RENDER_QUALITY.videoMaxKbps, Math.floor((VIDEO.targetMaxBytes * 8 * 0.92) / seconds / 1000) - 128));
}

async function upload(ctx: WorkerContext, file: string, key: string, contentType: string): Promise<RenderOutput> {
  const put = await ctx.storage.put(key, await readFile(file), contentType);
  return { key, contentType, bytes: put.bytes };
}

/** Whether the event holds a bought feature (e.g. `website_royale`, the white-label plan). */
async function hasFeature(ctx: WorkerContext, eventId: string, feature: Feature): Promise<boolean> {
  const [row] = await ctx.db
    .select({ feature: entitlements.feature })
    .from(entitlements)
    .where(and(eq(entitlements.eventId, eventId), eq(entitlements.feature, feature)))
    .limit(1);
  return Boolean(row);
}
