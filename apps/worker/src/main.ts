import { QUEUES, type AiClipJobData, type RenderJobData } from '@cardai/shared';
import { recordAppError } from '@cardai/db';
import { Worker } from 'bullmq';
import { createAiClipProcessor, settleFailedClip } from './ai-clip/ai-clip.processor.js';
import { createContext } from './context.js';
import { RemotionRuntime } from './remotion.js';
import { createRenderProcessor, settleFailedRender } from './render/render.processor.js';

const ctx = createContext();
const remotion = new RemotionRuntime(ctx.log, {
  recycleAfterJobs: ctx.env.BROWSER_RECYCLE_AFTER,
  usePrebuilt: ctx.env.NODE_ENV === 'production',
  idleCloseSec: ctx.env.BROWSER_IDLE_CLOSE_SEC,
});

const MAX_STALLS = 3;

// Warm up before taking jobs so the first customer does not wait for bundling. With an idle close
// set, Chrome starts on the first job instead (the headless shell launches in about a second).
await remotion.warmUp();

const renderWorker = new Worker<RenderJobData>(QUEUES.render, createRenderProcessor(ctx, remotion), {
  connection: ctx.redis,
  concurrency: ctx.env.RENDER_CONCURRENCY,
  lockDuration: 5 * 60_000,
  // A deploy that restarts the worker mid-render counts as a stall. The default allows only one.
  maxStalledCount: MAX_STALLS,
  // Keep finished jobs out of Redis memory; the renders table is the source of truth.
  removeOnComplete: { count: 200 },
  removeOnFail: { count: 500, age: 7 * 24 * 3600 },
});

const clipWorker = new Worker<AiClipJobData>(QUEUES.aiClip, createAiClipProcessor(ctx), {
  connection: ctx.redis,
  concurrency: 4,
  lockDuration: 20 * 60_000,
  maxStalledCount: MAX_STALLS,
  removeOnComplete: { count: 200 },
  removeOnFail: { count: 500, age: 7 * 24 * 3600 },
});

// A job BullMQ gives up on (stalled too often) fails without reaching the processor.
renderWorker.on('failed', (job) => {
  if (job) void settleFailedRender(ctx, job).catch((err: unknown) => ctx.log.error({ err, jobId: job.id }, 'could not mark render failed'));
});
clipWorker.on('failed', (job) => {
  if (job) void settleFailedClip(ctx, job).catch((err: unknown) => ctx.log.error({ err, jobId: job.id }, 'could not mark AI clip failed'));
});

for (const w of [renderWorker, clipWorker]) {
  w.on('failed', (job, err) => {
    ctx.log.warn({ jobId: job?.id, queue: w.name, err: err.message }, 'job failed');
    // Only the final attempt is an error worth grouping; retries that later succeed are noise.
    if (!job || job.attemptsMade >= (job.opts.attempts ?? 1)) void recordAppError(ctx.db, { source: 'worker', message: err.message, stack: err.stack, url: `queue:${w.name}` });
  });
  w.on('error', (err) => ctx.log.error({ err, queue: w.name }, 'worker error'));
}
ctx.log.info({ concurrency: ctx.env.RENDER_CONCURRENCY, tabsPerVideo: ctx.env.REMOTION_CONCURRENCY }, 'workers started');

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  ctx.log.info({ signal }, 'shutting down — finishing in-flight jobs');
  await Promise.allSettled([renderWorker.close(), clipWorker.close()]);
  await remotion.close();
  await ctx.close();
  process.exit(0);
}
// A stray rejected promise (a DB blip in a fire-and-forget write) must not take down every
// in-flight render with it: log it and keep working.
process.on('unhandledRejection', (reason) => {
  ctx.log.error({ err: reason }, 'unhandled rejection');
  void recordAppError(ctx.db, { source: 'worker', message: String((reason as Error)?.message ?? reason), stack: (reason as Error)?.stack, url: 'unhandledRejection' }).catch(() => undefined);
});
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
