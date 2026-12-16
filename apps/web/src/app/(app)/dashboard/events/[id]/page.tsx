'use client';

import { getEventType, whatsappShareUrl, type SiteSettingsDto } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { Brush, CalendarDays, ChartColumn, Check, Mail, Film, Image as ImageIcon, Loader2, ChevronDown, ChevronLeft, Crown, Gift, Globe, HeartHandshake, MapPin, MessageSquareReply, Palette, PartyPopper, Pencil, Printer, Send, Trash2, Users, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useEffect, useRef, useState } from 'react';
import { buttonClass } from '@/components/ui/button';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { InvitationLoadError } from '@/features/event/invitation-load-error';
import { PageSkeleton } from '@/components/ui/skeletons';
import { useMediaQuery } from '@/lib/use-media-query';
import { useDeleteInvitation } from '@/features/event/use-delete-invitation';
import { useEvent, useRenders, qk } from '@/lib/hooks';
import { api, ApiError } from '@/lib/api';
import { toast } from 'sonner';
import { track } from '@/lib/track';
import { useDateLocale } from '@/lib/use-date-locale';
import { withCredit } from '@/lib/share-credit';

/** Only the open tab is shown, so each panel is its own chunk, fetched when its tab is first opened. */
const panelLoading = () => <PageSkeleton variant="form" />;
// The card drawing (all art and recipes) follows the page, so the tabs can be used first.
const EventDesignPreview = dynamic(() => import('@/features/event/design-preview').then((m) => m.EventDesignPreview), {
  loading: () => <div className="skeleton aspect-[9/16] w-full rounded-xl" />,
});
const OverviewPanel = dynamic(() => import('@/features/event/overview-panel').then((m) => m.OverviewPanel), { loading: panelLoading });
const DesignPanel = dynamic(() => import('@/features/event/design-panel').then((m) => m.DesignPanel), { loading: panelLoading });
const SharePanel = dynamic(() => import('@/features/event/share-panel').then((m) => m.SharePanel), { loading: panelLoading });
const EditPanel = dynamic(() => import('@/features/event/edit-panel').then((m) => m.EditPanel), { loading: panelLoading });
const GuestsPanel = dynamic(() => import('@/features/event/guests-panel').then((m) => m.GuestsPanel), { loading: panelLoading });
const RsvpPanel = dynamic(() => import('@/features/event/rsvp-panel').then((m) => m.RsvpPanel), { loading: panelLoading });
const UpgradePanel = dynamic(() => import('@/features/event/upgrade-panel').then((m) => m.UpgradePanel), { loading: panelLoading });
const PrintPanel = dynamic(() => import('@/features/event/print-panel').then((m) => m.PrintPanel), { loading: panelLoading });
const GiftsPanel = dynamic(() => import('@/features/event/gifts-panel').then((m) => m.GiftsPanel), { loading: panelLoading });
const FamilyPanel = dynamic(() => import('@/features/event/family-panel').then((m) => m.FamilyPanel), { loading: panelLoading });

/**
 * `edit`: hidden from co-hosts who may only manage guests or view.
 * One tab per question: how is it doing (Overview), send it (Share), who is coming (Guests), how it
 * looks (Design), what it says (Details). Print, Shagun and Co-hosts open from "More tools" on the
 * Overview, Upgrade from the header; while open, each shows as an extra tab with a close button.
 */
const TABS = [
  { id: 'overview', label: 'Overview', icon: ChartColumn, edit: false },
  { id: 'share', label: 'Share & download', icon: Send, edit: false },
  { id: 'guests', label: 'Guests', icon: Users, edit: false },
  { id: 'design', label: 'Design', icon: Palette, edit: true },
  { id: 'edit', label: 'Details', icon: Pencil, edit: true },
  { id: 'gifts', label: 'Shagun', icon: Gift, edit: false },
  { id: 'family', label: 'Co-hosts', icon: HeartHandshake, edit: false },
  { id: 'upgrade', label: 'Upgrade', icon: Crown, edit: true },
  { id: 'print', label: 'Print', icon: Printer, edit: true },
] as const;

const PRIMARY_TABS = new Set<string>(['overview', 'share', 'guests', 'design', 'edit']);
/** Old links (emails, the WhatsApp bot) still say ?tab=rsvp: replies now live inside Guests. */
const TAB_ALIASES: Record<string, TabId> = { rsvp: 'guests' };
/** What counts as "fully upgraded" for the header's Upgrade button. */
const UPGRADED = ['image_hd', 'video_hd', 'website_premium'];

const dayMs = 86_400_000;
/** Whole calendar days from today to `iso` (negative once passed). */
const daysTo = (iso: string) => {
  const a = new Date(iso);
  const b = new Date();
  return Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime() - new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime()) / dayMs);
};
type TabId = (typeof TABS)[number]['id'];

function EventWorkspace() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const { data: event, isLoading, error, refetch } = useEvent(id);
  const askedTab = search.get('tab') ?? '';
  const initialTab = TAB_ALIASES[askedTab] ?? TABS.find((t) => t.id === askedTab)?.id;
  const [tab, setTab] = useState<TabId | undefined>(search.get('upgrade') ? 'upgrade' : initialTab);
  /** Guests tab: the list, or replies & headcount (?tab=rsvp opens the replies). */
  const [guestView, setGuestView] = useState<'list' | 'replies'>(askedTab === 'rsvp' ? 'replies' : 'list');
  const [mode, setMode] = useState<'card' | 'video'>('card');
  const justCreated = search.get('created') === '1';
  const [showPreview, setShowPreview] = useState(false);
  /** A design being tried on in the Details tab: previewed here, saved only on "Save design". */
  const [trying, setTrying] = useState<string>();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  /** Phones: the open tab is scrolled to the middle of the strip, so it is never half hidden. */
  const tabBar = useRef<HTMLDivElement>(null);
  const loaded = Boolean(event);
  useEffect(() => {
    const bar = tabBar.current;
    const on = bar?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (bar && on) bar.scrollTo({ left: on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }, [tab, loaded]);
  const t = useTranslations('event');

  if (isLoading) return <PageSkeleton variant="workspace" />;
  // With the invitation already on screen, a failed background refresh changes nothing.
  if (!event) return <InvitationLoadError error={error} onRetry={refetch} />;

  // No tab asked for: a live invitation opens on its numbers, a new or unpublished one on sharing.
  // Decided once, so publishing from the Share tab does not move the host elsewhere.
  if (!tab) setTab(justCreated || event.status !== 'published' ? 'share' : 'overview');

  const canEdit = event.access === 'owner' || event.access === 'editor';
  const tabs = TABS.filter((t) => canEdit || !t.edit);
  const current = tabs.find((t) => t.id === tab)?.id ?? 'overview';

  /** The tab is kept in the address, so a refresh or the back button returns to it. */
  const select = (id: TabId, view = guestView) => {
    setTab(id);
    setGuestView(view);
    const q = new URLSearchParams(window.location.search);
    q.set('tab', id === 'guests' && view === 'replies' ? 'rsvp' : id);
    if (id !== 'upgrade') q.delete('upgrade');
    window.history.replaceState(null, '', `?${q}`);
  };
  const open = (id: TabId, view?: 'list' | 'replies') => {
    select(id, view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const goUpgrade = () => {
    if (!canEdit) return;
    open('upgrade');
  };
  const contextTab = tabs.find((tb) => tb.id === current && !PRIMARY_TABS.has(tb.id));

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/dashboard"
          className="group inline-flex items-center gap-1.5 text-xs text-ink-soft transition-colors hover:text-ink touch:min-h-9"
        >
          <ChevronLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden />
          {t('back')}
        </Link>
        {/* Phones: the preview opens on demand, so the tools come first and Remotion is only
            downloaded when asked for. Desktop always shows it at the side. */}
        <button
          type="button"
          onClick={() => setShowPreview((s) => !s)}
          aria-expanded={showPreview}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-ink/15 bg-surface px-3 text-xs lg:hidden"
        >
          {showPreview ? t('hidePreview') : t('showPreview')}
          <ChevronDown className={`size-4 text-ink-soft transition-transform ${showPreview ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </div>

      {justCreated && <ReadyBanner onDismiss={() => router.replace(`/dashboard/events/${id}`)} />}

      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_300px] lg:gap-10">
        <div className="min-w-0">
          <EventHeader
            event={event}
            onUpgrade={canEdit && !UPGRADED.every((f) => event.features.includes(f)) ? goUpgrade : undefined}
          />

          {/* Underline tabs on a solid strip: sticky under the header, no blur. */}
          <div className="sticky top-14 z-10 lg:top-0 -mx-4 mt-8 border-b border-ink/10 bg-ivory/90 px-4 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
            <div ref={tabBar} role="tablist" aria-label="Invitation tools" className="relative -mb-px flex gap-6 overflow-x-auto [scrollbar-width:none] max-[420px]:gap-4 sm:gap-7">
              {tabs.filter((tb) => PRIMARY_TABS.has(tb.id)).map((tb) => (
                <button
                  key={tb.id}
                  type="button"
                  role="tab"
                  aria-selected={current === tb.id}
                  onClick={() => select(tb.id)}
                  className="inline-flex h-12 shrink-0 items-center gap-2 border-b-2 border-transparent text-sm text-ink-soft transition-colors hover:text-ink aria-selected:border-primary aria-selected:text-ink"
                >
                  <tb.icon className="size-[0.95rem] max-[420px]:hidden" strokeWidth={1.6} aria-hidden />
                  {t(`tabs.${tb.id}`)}
                </button>
              ))}
              {contextTab && (
                <span className="inline-flex h-12 shrink-0 items-center gap-2 border-b-2 border-primary text-sm text-ink" role="tab" aria-selected>
                  <contextTab.icon className="size-[0.95rem] max-[420px]:hidden" strokeWidth={1.6} aria-hidden />
                  {t(`tabs.${contextTab.id}`)}
                  <button
                    type="button"
                    onClick={() => select('overview')}
                    className="hit -mr-1 grid size-6 place-items-center rounded-[var(--radius-control)] text-ink-soft hover:bg-ink/[0.06] hover:text-ink"
                    aria-label={t('closeTab')}
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </span>
              )}
            </div>
          </div>

          <div key={current} className="mt-6 animate-fade-up" role="tabpanel">
            {current === 'overview' && (
              <OverviewPanel
                event={event}
                onOpen={(to) => (to === 'replies' ? open('guests', 'replies') : open(to, 'list'))}
                report={event.access === 'owner' && event.status === 'published' ? <EmailReportButton eventId={event.id} /> : undefined}
              />
            )}
            {current === 'design' && <DesignPanel event={event} onUpgrade={goUpgrade} />}
            {current === 'share' && <SharePanel event={event} onUpgrade={goUpgrade} onOpen={(id) => open(id)} />}
            {current === 'edit' && <EditPanel event={event} onUpgrade={goUpgrade} trying={trying} onTry={setTrying} />}
            {current === 'guests' && (
              <div className="flex flex-col gap-5">
                {/* One place for guests: who was sent what, who opened, who replied, and the headcount. */}
                <div className="seg w-full max-w-md [&>button]:basis-0" role="radiogroup" aria-label={t('tabs.guests')}>
                  {(
                    [
                      ['list', Users, t('guestList')],
                      ['replies', MessageSquareReply, t('headcount')],
                    ] as const
                  ).map(([v, Icon, label]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={guestView === v}
                      onClick={() => select('guests', v)}
                    >
                      <Icon className="size-4 shrink-0 max-[420px]:hidden" aria-hidden />
                      {label}
                    </button>
                  ))}
                </div>
                {guestView === 'list' ? <GuestsPanel event={event} onUpgrade={goUpgrade} /> : <RsvpPanel event={event} onUpgrade={goUpgrade} />}
              </div>
            )}
            {current === 'gifts' && <GiftsPanel event={event} />}
            {current === 'family' && <FamilyPanel event={event} />}
            {current === 'upgrade' && <UpgradePanel event={event} />}
            {current === 'print' && <PrintPanel event={event} onUpgrade={goUpgrade} />}
          </div>

          {event.access === 'owner' && current === 'edit' && <DeleteInvitation event={event} />}
        </div>

        {/* Phones: opened with the button at the top. Desktop: sticky side preview. */}
        <aside className={`order-first lg:order-none ${showPreview ? '' : 'max-lg:hidden'}`}>
          <div className="sticky top-24 mx-auto max-w-[280px] lg:top-16 lg:max-w-none">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <span className="kicker max-lg:!hidden">{t('preview')}</span>
              <div className="seg" role="radiogroup" aria-label="Preview type">
                {(['card', 'video'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={mode === m}
                    onClick={() => setMode(m)}
                    className="capitalize"
                  >
                    {t(m)}
                  </button>
                ))}
              </div>
            </div>
            {(showPreview || isDesktop) && <EventDesignPreview event={event} mode={mode} templateId={current === 'edit' ? trying : undefined} />}
          </div>
        </aside>
      </div>
    </div>
  );
}

/** A header action: an icon over its label on phones, a normal button from tablet up. */
const TILE =
  'press sm:!px-3.5 sm:!text-sm max-sm:min-h-14 max-sm:!h-auto max-sm:flex-1 max-sm:basis-0 max-sm:flex-col max-sm:!gap-1 max-sm:!whitespace-normal max-sm:!rounded-[var(--radius-card)] max-sm:!px-1 max-sm:py-2 max-sm:text-center max-sm:!text-[0.6875rem] max-sm:leading-tight min-[390px]:max-sm:!text-xs';

/** Summary of the invitation: what, when, where, and the main actions. */
function EventHeader({ event, onUpgrade }: { event: NonNullable<ReturnType<typeof useEvent>['data']>; onUpgrade?: () => void }) {
  const t = useTranslations('event');
  const dateLocale = useDateLocale();
  const type = getEventType(event.type);
  const live = event.status === 'published';
  const first = [...event.functions].sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  const days = first ? daysTo(first.startsAt) : null;
  const tShare = useTranslations('share');
  // The same link as the Share tab (short or custom link when there is one).
  const site = useQuery({ queryKey: qk.site(event.id), queryFn: () => api<SiteSettingsDto>(`/events/${event.id}/site`), enabled: live });
  // Phones: share the card image with the link in one go (people open a picture far more than a
  // bare link). The file is fetched ahead so the share sheet opens within the tap.
  const { data: renders } = useRenders(event.id);
  // Only a full-quality file is ever shared; with just the app's preview, the link goes instead.
  const img = renders?.find((r) => r.format === 'image' && r.status === 'completed' && !r.stale && !r.preview);
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    const o = img?.outputs[0];
    // Touch devices only: on a computer the button opens WhatsApp Web with the link as before.
    if (!o || typeof navigator === 'undefined' || !navigator.canShare || !matchMedia('(pointer: coarse)').matches) return;
    let alive = true;
    fetch(o.url)
      .then((r) => r.blob())
      .then((b) => {
        const f = new File([b], `${event.slug}.${o.contentType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'png'}`, { type: o.contentType });
        if (alive && navigator.canShare({ files: [f] })) setFile(f);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [img, event.slug]);
  const share = async () => {
    const url = site.data?.vanityUrl ?? site.data?.shortUrl ?? `${window.location.origin}/i/${event.slug}`;
    const text = withCredit(tShare('invited', { title: event.title, url }), event.features);
    if (file && img) {
      try {
        // Counts the free image now that it is really shared (same file: no new render).
        await api('/renders', { method: 'POST', json: { eventId: event.id, format: 'image' } });
        await navigator.share({ files: [file], text });
        track('share', { props: { kind: 'file+link', eventId: event.id } });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // closed the share sheet
        // Free images used up or sharing failed: fall back to the link.
      }
    }
    track('share', { props: { kind: 'link', eventId: event.id } });
    window.open(whatsappShareUrl(text), '_blank', 'noopener');
  };

  return (
    <section className="border-b border-ink/10 pb-6">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className={`inline-flex h-6 items-center gap-2 rounded-full px-2.5 text-xs ${live ? 'bg-reply-yes/12 text-reply-yes' : 'bg-ink/10 text-ink-soft'}`}>
              <span className={`size-1.5 rounded-full ${live ? 'animate-pulse bg-current' : 'bg-ink-soft/50'}`} aria-hidden />
              {live ? t('live') : t('draft')}
            </span>
            <span className="text-xs text-ink-soft">
              <span aria-hidden>{type.emoji}</span> {type.label.split(' / ')[0]}
            </span>
            {event.access !== 'owner' && (
              <span className="inline-flex h-6 items-center rounded-full bg-ink/10 px-2.5 text-xs text-ink-soft">{t('coHost')}</span>
            )}
            {event.settings.saveTheDate && (
              <span className="inline-flex h-6 items-center rounded-full bg-gold/10 px-2.5 text-xs text-gold">{t('saveTheDate')}</span>
            )}
          </div>
          <h1 className="page-title mt-4" lang={event.language}>
            {event.title}
          </h1>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-soft">
            {first && (
              <li className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4" aria-hidden />
                {new Date(first.startsAt).toLocaleDateString(dateLocale, { weekday: 'short', day: 'numeric', month: 'long' })}
                {event.functions.length > 1 && `, ${t('firstOf', { name: first.name, n: event.functions.length })}`}
              </li>
            )}
            {first?.venueName && (
              <li className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" aria-hidden />
                {first.venueName}
              </li>
            )}
            {days !== null && days >= 0 && (
              <li className="inline-flex items-center gap-1.5 text-xs text-ink sm:hidden">
                <span className="size-1.5 rounded-full bg-gold" aria-hidden />
                {days === 0 ? t('today') : days === 1 ? t('dayToGoN1') : t('daysToGoN', { n: days })}
              </li>
            )}
          </ul>
        </div>
        {days !== null && days >= 0 && (
          <div className="shrink-0 rounded-[var(--radius-card)] bg-primary/10 px-4 py-3 text-center text-primary max-sm:hidden">
            <p className="font-display text-4xl font-medium leading-none">{days === 0 ? t('today') : days}</p>
            {days > 0 && <p className="mt-1.5 text-[0.8125rem]">{days === 1 ? t('dayToGo') : t('daysToGo')}</p>}
          </div>
        )}
      </div>
      {/* As many per row as their words allow: Tamil and Malayalam labels are twice as long as English. */}
      <div className="mt-5 flex flex-wrap gap-2">
        {live && (
          <button type="button" onClick={() => void share()} className={buttonClass('primary', 'md', 'press max-sm:h-11 max-sm:w-full sm:!px-3.5 sm:!text-sm')}>
            <WhatsAppIcon className="size-4" />
            {t('shareWhatsapp')}
          </button>
        )}
        {/* Phones: one row of icon tiles, whose words may wrap. Wider: ordinary buttons. */}
        <div className="flex gap-1.5 empty:hidden max-sm:w-full max-sm:flex-wrap sm:contents">
        {(event.access === 'owner' || event.access === 'editor') && (
          <>
            <Link href={`/editor/${event.id}`} className={buttonClass(live ? 'line' : 'primary', 'md', TILE)}>
              <Brush className="size-4" aria-hidden />
              {t('editCard')}
            </Link>
            <Link href={`/builder/${event.id}`} className={buttonClass('line', 'md', TILE)}>
              <Globe className="size-4" aria-hidden />
              {t('editSite')}
            </Link>
          </>
        )}
        {onUpgrade && (
          <button type="button" onClick={onUpgrade} className={buttonClass('line', 'md', TILE)}>
            <Crown className="size-4 text-gold" aria-hidden />
            {t('tabs.upgrade')}
          </button>
        )}
        </div>
      </div>
    </section>
  );
}

/** Kept apart at the bottom, away from the everyday actions. */
function DeleteInvitation({ event }: { event: NonNullable<ReturnType<typeof useEvent>['data']> }) {
  const t = useTranslations('deleteInvite');
  const router = useRouter();
  const { remove, deleting } = useDeleteInvitation();
  return (
    <div className="mt-12 border-t border-ink/10 pt-5">
      <button
        type="button"
        disabled={deleting}
        // Leave first: this page would otherwise refetch the invitation and say it was not found.
        onClick={() => void remove({ id: event.id, title: event.title, paid: event.features.length > 0 }, () => router.replace('/dashboard'))}
        className={buttonClass('line', 'sm', 'press !text-sindoor')}
      >
        {deleting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
        {t('action')}
      </button>
    </div>
  );
}

/**
 * After saving: the link is live; the image and video are made (in full quality) only when the
 * user shares or downloads them, so nothing is rendered just because an invitation was saved.
 */
function ReadyBanner({ onDismiss }: { onDismiss: () => void }) {
  const t = useTranslations('event');
  const ts = useTranslations('share');
  const items = [
    { icon: Globe, label: ts('hubSite'), ready: true, text: ts('hubLive') },
    { icon: ImageIcon, label: ts('hubImage'), ready: false, text: ts('hubOnShare') },
    { icon: Film, label: ts('hubVideo'), ready: false, text: ts('hubOnShare') },
  ];
  return (
    <div className="mt-5 animate-fade-up rounded-[var(--radius-card)] border border-ink/10 border-l-2 border-l-gold bg-ink/[0.02] p-4 sm:p-5" role="status">
      <div className="flex items-start gap-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
          <PartyPopper className="size-4" strokeWidth={1.6} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-ink">{t('savedTitle')}</p>
          <p className="mt-0.5 text-sm text-ink-soft">{t('savedBody')}</p>
        </div>
        <button type="button" className="text-xs text-ink-soft underline underline-offset-4 hover:text-ink" onClick={onDismiss}>
          {t('dismiss')}
        </button>
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-3 sm:pl-[3.25rem]">
        {items.map((it) => (
          <li key={it.label} className="flex items-center gap-2.5 rounded-[var(--radius-control)] border border-ink/10 px-3 py-2 text-sm">
            <it.icon className="size-4 shrink-0 text-ink-soft" strokeWidth={1.6} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{it.label}</span>
            {it.ready ? (
              <span className="inline-flex items-center gap-1 text-xs text-leaf">
                <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
                {it.text}
              </span>
            ) : (
              <span className="text-xs text-ink-soft">{it.text}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function EventPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="workspace" />}>
      <EventWorkspace />
    </Suspense>
  );
}

/** Owner asks for this invitation's numbers (views, RSVPs, wishes) by email. */
function EmailReportButton({ eventId }: { eventId: string }) {
  const t = useTranslations('event');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      const r = await api<{ to: string }>(`/mail/report/${eventId}`, { method: 'POST' });
      toast.success(t('emailReportSent', { email: r.to }));
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void send()}
      disabled={busy}
      title={t('emailReportHint')}
      className="inline-flex items-center gap-1.5 underline-offset-2 transition-colors hover:text-ink hover:underline disabled:opacity-50"
    >
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Mail className="size-4" aria-hidden />}
      {t('emailReport')}
    </button>
  );
}
