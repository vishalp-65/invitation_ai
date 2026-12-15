import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { OpenRouterClient } from './openrouter-client.js';

const client = new OpenRouterClient({ apiKey: 'secret' });
afterEach(() => vi.unstubAllGlobals());

it('sends the API key only to OpenRouter when downloading', async () => {
  const fetched = vi.fn(async (_url: string, _init?: RequestInit) => new Response('file'));
  vi.stubGlobal('fetch', fetched);
  await client.download('https://openrouter.ai/api/v1/videos/1/content');
  await client.download('https://files.example.com/1.mp4');
  const keyOf = (i: number) => new Headers(fetched.mock.calls[i]![1]?.headers).get('authorization');
  expect(keyOf(0)).toBe('Bearer secret');
  expect(keyOf(1)).toBeNull();
});

it('reports the cost of both tries when the first answer was unusable', async () => {
  const answer = (content: string, cost: number) => new Response(JSON.stringify({ model: 'm', choices: [{ message: { content } }], usage: { cost } }));
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(answer('nonsense', 0.5)).mockResolvedValueOnce(answer('{"a":1}', 0.25)));
  const { data, usage } = await client.chatJson({ models: ['m'], system: 's', user: 'u', schema: z.object({ a: z.number() }), schemaName: 'x' });
  expect(data).toEqual({ a: 1 });
  expect(usage.costUsd).toBe(0.75);
});
