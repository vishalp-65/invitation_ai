import { clipPrompt } from '@cardai/ai';
import { aiGenerations, and, entitlements, eq, events, mediaAssets, ne, sql } from '@cardai/db';
import { AI_CLIP_SECONDS, BUILTIN_TEMPLATES, faithOf, findBuiltinTemplate, getEventType, type AiClipJobData } from '@cardai/shared';
import type { Job } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type { WorkerContext } from '../context.js';

const POLL_MS = 10_000;
const MAX_WAIT_MS = 15 * 60_000;
/** Consecutive status-check errors (about a minute of them) before the clip is given up. */
const MAX_POLL_ERRORS = 6;

/**
 * Generates a short cinematic intro via OpenRouter's async video API.
 * Cost control: 720p, no audio (our music track is used), 6 s, one attempt; credit refunded on failure.
 */
export function createAiClipProcessor(ctx: WorkerContext) {
  return async function process(job: Job<AiClipJobData>): Promise<void> {
    const [gen] = await ctx.db.select().from(aiGenerations).where(eq(aiGenerations.id, job.data.generationId));
    if (!gen || gen.status === 'completed' || gen.status === 'failed' || !gen.eventId || !gen.userId) return;
    const log = ctx.log.child({ generationId: gen.id });
    const input = gen.input as { prompt: string | null; firstFrameUrl: string | null; templateId: string; eventType: string; community?: string | null };

    try {
      await ctx.db.update(aiGenerations).set({ status: 'processing' }).where(eq(aiGenerations.id, gen.id));
      // A stalled job that BullMQ re-runs resumes the video it already paid for instead of ordering another.
      let externalId = gen.externalId;
      if (externalId) {
        log.warn({ externalId }, 'resuming AI clip already submitted');
      } else {
        const theme = (findBuiltinTemplate(input.templateId) ?? BUILTIN_TEMPLATES[0]!).theme;
        const submitted = await ctx.ai.submitVideo({
          model: gen.model ?? ctx.env.AI_VIDEO_MODEL,
          prompt: clipPrompt({ eventLabel: getEventType(input.eventType).label, theme, extra: input.prompt ?? undefined, faith: faithOf(input.eventType, input.community) }),
          durationSec: AI_CLIP_SECONDS,
          resolution: '720p',
          aspectRatio: '9:16',
          firstFrameUrl: input.firstFrameUrl ?? undefined,
          generateAudio: false,
        });
        externalId = submitted.id;
        await ctx.db.update(aiGenerations).set({ externalId }).where(eq(aiGenerations.id, gen.id));
      }

      // The video is already paid for once submitted, so one failed status check must not throw it
      // away: only several failures in a row (or the deadline) end the wait.
      const deadline = Date.now() + MAX_WAIT_MS;
      const id = externalId;
      let pollErrors = 0;
      const check = async (): Promise<Awaited<ReturnType<typeof ctx.ai.getVideo>> | null> => {
        try {
          const s = await ctx.ai.getVideo(id);
          pollErrors = 0;
          return s;
        } catch (err) {
          if (++pollErrors >= MAX_POLL_ERRORS) throw err;
          log.warn({ err, pollErrors }, 'AI clip status check failed; retrying');
          return null;
        }
      };
      let status = await check();
      while (!status || !['completed', 'failed', 'cancelled', 'expired'].includes(status.status)) {
        if (Date.now() > deadline) throw new Error('AI clip timed out');
        await sleep(POLL_MS);
        status = await check();
      }
      if (status.status !== 'completed' || !status.urls[0]) throw new Error(status.error ?? `AI clip ${status.status}`);

      const videoUrl = status.urls[0];
      let bytes: Awaited<ReturnType<typeof ctx.ai.download>> | undefined;
      for (let attempt = 1; !bytes; attempt++) {
        try {
          bytes = await ctx.ai.download(videoUrl);
        } catch (err) {
          if (attempt >= 3) throw err;
          log.warn({ err, attempt }, 'AI clip download failed; retrying');
          await sleep(5_000 * attempt);
        }
      }
      const assetId = randomUUID();
      const key = `u/${gen.userId}/${assetId}.mp4`;
      await ctx.storage.put(key, bytes, 'video/mp4');
      await ctx.db.insert(mediaAssets).values({
        id: assetId,
        userId: gen.userId,
        eventId: gen.eventId,
        kind: 'ai_clip',
        storageKey: key,
        contentType: 'video/mp4',
        bytes: bytes.byteLength,
        ready: true,
        meta: { model: gen.model },
      });
      await ctx.db
        .update(aiGenerations)
        .set({ status: 'completed', assetId, completedAt: new Date(), costUsd: status.costUsd?.toString() })
        .where(eq(aiGenerations.id, gen.id));
      // Attach to the event so the next video render includes it.
      await ctx.db
        .update(events)
        .set({ settings: sql`jsonb_set(${events.settings}, '{aiClipAssetId}', to_jsonb(${assetId}::text))`, updatedAt: new Date() })
        .where(eq(events.id, gen.eventId));
      await ctx.notifications.add('ai_clip.completed', { kind: 'ai_clip.completed', generationId: gen.id });
      log.info('AI clip ready');
    } catch (err) {
      log.error({ err }, 'AI clip failed, refunding credit');
      // Only the run that actually moves the row to `failed` refunds, so a credit is never returned twice.
      const [failed] = await ctx.db
        .update(aiGenerations)
        .set({ status: 'failed', error: (err as Error).message.slice(0, 500) })
        .where(and(eq(aiGenerations.id, gen.id), ne(aiGenerations.status, 'failed'), ne(aiGenerations.status, 'completed')))
        .returning({ id: aiGenerations.id });
      if (failed) {
        await ctx.db
          .update(entitlements)
          .set({ credits: sql`${entitlements.credits} + 1` })
          .where(and(eq(entitlements.eventId, gen.eventId), eq(entitlements.feature, 'ai_clip')));
      }
    }
  };
}
