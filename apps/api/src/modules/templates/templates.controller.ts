import { COMMUNITIES, EVENT_TYPE_IDS } from '@cardai/shared';
import { Controller, Get, Headers, Param, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import { Public } from '../../common/auth.decorators.js';
import { ZQuery } from '../../common/zod.js';
import { TemplatesService } from './templates.service.js';

const listQuery = z.object({
  eventType: z.enum(EVENT_TYPE_IDS).optional(),
  community: z.enum(COMMUNITIES).optional(),
  q: z.string().max(60).optional(),
  styles: z.string().max(200).transform((v) => v.split(',').filter(Boolean)).optional(),
  colors: z.string().max(200).transform((v) => v.split(',').filter(Boolean)).optional(),
  premium: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  /** Built-ins as `{ ref, premium, … }`: the web app fills them in from its bundle (shared `hydrateTemplates`). */
  compact: z.enum(['1', 'true']).transform(() => true).optional(),
});

/**
 * The list is the same for every visitor and changes only when an admin edits the catalogue
 * (the service cache lives 60 s), so browsers and the CDN may keep it briefly and revalidate
 * with the ETag; unchanged lists come back as a bodiless 304.
 */
const LIST_CACHE = 'public, max-age=60, stale-while-revalidate=600';

@Public()
@Controller('templates')
export class TemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Get()
  async list(
    @ZQuery(listQuery) query: z.infer<typeof listQuery>,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { compact, ...filter } = query;
    const { body, etag } = await this.templates.listBody(filter, Boolean(compact));
    reply.header('Cache-Control', LIST_CACHE).header('ETag', etag).header('Vary', 'Accept-Encoding');
    if (ifNoneMatch && ifNoneMatch.split(',').some((t) => t.trim() === etag)) {
      reply.code(304);
      return '';
    }
    reply.header('Content-Type', 'application/json; charset=utf-8');
    return body;
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.templates.resolve(id);
  }
}
