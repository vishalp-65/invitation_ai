import { describe, expect, it, vi } from 'vitest';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { AiService } = await import('./ai.service.js');

function setup(fail: { photo?: boolean; insert?: boolean; queue?: boolean } = {}) {
  const entitlements = { consumeCredit: vi.fn(async () => undefined), refundCredit: vi.fn(async () => undefined) };
  const closed = vi.fn();
  const db = {
    insert: () => ({ values: async () => { if (fail.insert) throw new Error('db down'); } }),
    update: () => ({ set: (v: unknown) => ({ where: async () => void closed(v) }) }),
  };
  const queue = { add: vi.fn(async () => { if (fail.queue) throw new Error('redis down'); }) };
  const events = { getOwned: async () => ({ id: 'e1', templateId: 't', type: 'wedding', community: null }) };
  const media = { getOwnedAsset: async () => { if (fail.photo) throw new Error('not yours'); return { id: 'a1' }; }, urlsFor: async () => new Map([['a1', 'https://x/a1.jpg']]) };
  const ai = new AiService({ OPENROUTER_API_KEY: 'k', AI_VIDEO_MODEL: 'm' } as never, db as never, null as never, null as never, queue as never, events as never, media as never, entitlements as never, null as never);
  return { run: () => ai.requestClip({ id: 'u1' } as never, { eventId: 'e1', firstFrameAssetId: 'a1' } as never), entitlements, closed, queue };
}

describe('AI clip credit', () => {
  it('is spent once when the clip is queued', async () => {
    const s = setup();
    await expect(s.run()).resolves.toMatchObject({ status: 'queued' });
    expect(s.entitlements.consumeCredit).toHaveBeenCalledTimes(1);
    expect(s.entitlements.refundCredit).not.toHaveBeenCalled();
  });

  it('is not touched when the photo is refused', async () => {
    const s = setup({ photo: true });
    await expect(s.run()).rejects.toThrow('not yours');
    expect(s.entitlements.consumeCredit).not.toHaveBeenCalled();
  });

  it.each([{ insert: true }, { queue: true }])('comes back when the clip cannot be queued: %o', async (fail) => {
    const s = setup(fail);
    await expect(s.run()).rejects.toThrow('down');
    expect(s.entitlements.refundCredit).toHaveBeenCalledWith('e1', 'ai_clip');
    expect(s.closed).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed' }));
  });
});
