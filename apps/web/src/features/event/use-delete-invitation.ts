import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { promptDialog } from '@/components/ui/confirm';
import { api } from '@/lib/api';
import { qk } from '@/lib/hooks';

/** Typed by the host to confirm; the same in every language so it can be typed on any keyboard. */
const CONFIRM_WORD = 'DELETE';

/** Permanently deletes the host's own invitation, after they type the confirm word. */
export function useDeleteInvitation() {
  const t = useTranslations('deleteInvite');
  const qc = useQueryClient();
  const [deleting, setDeleting] = useState(false);

  const remove = async (event: { id: string; title: string; paid: boolean }, onDeleted?: () => void) => {
    const typed = await promptDialog({
      title: t('title', { name: event.title }),
      body: event.paid ? `${t('body')} ${t('paidBody')}` : t('body'),
      label: t('typeToConfirm', { word: CONFIRM_WORD }),
      match: CONFIRM_WORD,
      confirmLabel: t('confirm'),
      cancelLabel: t('cancel'),
      danger: true,
    });
    if (typed === null) return;
    setDeleting(true);
    try {
      await api(`/events/${event.id}`, { method: 'DELETE' });
      // The create flow may still offer to change this invitation's design: forget it.
      const { useDraft } = await import('@/features/create/draft-store');
      if (useDraft.getState().lastEvent?.id === event.id) useDraft.getState().set({ lastEvent: undefined });
      toast.success(t('done'));
      onDeleted?.();
      qc.setQueryData<{ items: Array<{ id: string }> }>(qk.events, (d) => d && { ...d, items: d.items.filter((e) => e.id !== event.id) });
      await qc.invalidateQueries({ queryKey: qk.events, exact: true });
    } catch (e) {
      toast.error((e as Error).message || t('failed'));
    } finally {
      setDeleting(false);
    }
  };

  return { remove, deleting };
}
