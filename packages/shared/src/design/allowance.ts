/**
 * What a design's starting template already uses for free (see paidAllowance in paid.ts).
 * One function for the API (which decides on paid outputs) and the editor (its Premium badge
 * and unlock prompts), so both always agree.
 */
import type { EventContent, EventFunctionInput, EventSettings } from '../schemas/events.js';
import type { LanguageCode } from '../constants/languages.js';
import { templateSampleLanguage } from '../templates/showcase.js';
import type { TemplateDefinition } from '../templates/types.js';
import { designDataFrom } from './bindings.js';
import { buildDesign } from './build.js';
import { paidAllowance, type PaidAllowance } from './paid.js';

/** The event fields the template layout depends on (an EventDto, or the API's row + functions). */
export interface AllowanceEvent {
  content: EventContent;
  functions: ReadonlyArray<Pick<EventFunctionInput, 'name' | 'startsAt' | 'venueName'> & { venueAddress?: string | null; dressCode?: string | null; notes?: string | null }>;
  language: LanguageCode;
  type: string;
  community: string | null;
  settings: Pick<EventSettings, 'timezone' | 'rsvpDeadline' | 'photoAssetIds'>;
}

/**
 * The template's layout for this event, built the way the editor first built it, in the event's
 * language and the template's sample one (a design made before the host changed language keeps
 * the other language's fonts). Placeholder photos give it the same photo frames.
 */
export function templatePaidAllowance(template: TemplateDefinition, ev: AllowanceEvent): PaidAllowance {
  const photos = (ev.settings.photoAssetIds ?? []).map((_, i) => `photo-${i}`);
  const functions = ev.functions.map((f) => ({
    name: f.name,
    startsAt: f.startsAt,
    venueName: f.venueName,
    venueAddress: f.venueAddress ?? undefined,
    dressCode: f.dressCode ?? undefined,
    notes: f.notes ?? null,
  }));
  const build = (language: LanguageCode) =>
    buildDesign({
      template,
      data: designDataFrom({
        content: ev.content,
        functions,
        language,
        eventType: ev.type,
        community: ev.community,
        timezone: ev.settings.timezone,
        photos,
        rsvpDeadline: ev.settings.rsvpDeadline ?? null,
      }),
      language,
      eventType: ev.type,
      community: ev.community,
    });
  const languages = [...new Set<LanguageCode>([ev.language, templateSampleLanguage(template)])];
  return paidAllowance(languages.map(build));
}
