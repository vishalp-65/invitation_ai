import { describe, expect, it, vi } from 'vitest';

vi.mock('../../infra/infra.module.js', () => ({ DB: Symbol('DB'), DB_READ: Symbol('DB_READ'), REDIS: Symbol('REDIS'), STORAGE: Symbol('STORAGE'), OPENROUTER: Symbol('OPENROUTER') }));
const { RendersService } = await import('./renders.service.js');

describe('queueing a render', () => {
  it('closes the row when the queue is down, so the next try is not answered with a dead one', async () => {
    const closed = vi.fn();
    const db = {
      select: () => ({ from: () => ({ where: () => ({ orderBy: () => ({ limit: async () => [] }) }) }) }),
      insert: () => ({ values: () => ({ returning: async () => [{ id: 'r1' }] }) }),
      update: () => ({ set: (v: unknown) => ({ where: async () => void closed(v) }) }),
    };
    const queue = { add: async () => { throw new Error('redis down'); } };
    const events = { getOwned: async () => ({ id: 'e1', updatedAt: new Date(), templateId: 't' }), designPaidUses: async () => ({ paid: false, keys: [] }) };
    const entitlements = { forEvent: async () => ({ features: new Set(['image_hd']), credits: {}, since: {} }) };
    const svc = new RendersService(null as never, db as never, null as never, queue as never, events as never, entitlements as never);
    await expect(svc.create({ id: 'u1', role: 'user' } as never, { eventId: 'e1', format: 'image' } as never)).rejects.toThrow('could not start making your file');
    expect(closed).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed' }));
  });
});
