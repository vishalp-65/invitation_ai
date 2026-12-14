'use client';

import { BLANK_TEMPLATE_ID, designPaidUses, templatePaidAllowance, type DesignDoc, type EventDto, type PaidAllowance, type PaidSummary } from '@cardai/shared';
import { useMemo } from 'react';
import { useTemplate } from '@/lib/template-hooks';

/**
 * What the design's starting template uses for free, worked out the same way the API does before
 * a paid download (templatePaidAllowance), so the editor's Premium badge and the server agree.
 * null = blank canvas or an unknown template (all content counts); undefined = still loading.
 */
export function usePaidAllowance(event: EventDto | undefined, templateId: string | undefined): PaidAllowance | null | undefined {
  const blank = templateId === BLANK_TEMPLATE_ID;
  const { data: template, isError } = useTemplate(blank ? undefined : templateId);
  // Only the fields the template layout depends on, so a design save doesn't rebuild it.
  const content = event?.content;
  const functions = event?.functions;
  const settings = event?.settings;
  const language = event?.language;
  const type = event?.type;
  const community = event?.community;
  return useMemo(() => {
    if (!templateId || !content || !functions || !settings || !language || !type) return undefined;
    if (blank || isError) return null;
    if (!template) return undefined;
    return templatePaidAllowance(template, { content, functions, settings, language, type, community: community ?? null });
  }, [templateId, blank, isError, template, content, functions, settings, language, type, community]);
}

/** Paid things in a saved design, judged like the API (outside the editor: share hub). */
export function useDesignPaidUses(event: EventDto | undefined, doc: DesignDoc | null | undefined): PaidSummary {
  const allowance = usePaidAllowance(event, doc?.templateId);
  return useMemo(() => designPaidUses(doc, allowance), [doc, allowance]);
}
