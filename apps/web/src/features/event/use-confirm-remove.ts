import { useTranslations } from 'next-intl';
import { confirmDialog } from '@/components/ui/confirm';

/**
 * One-tap confirm before removing something that cannot be brought back (a guest and their reply,
 * a co-host, a gift entry). Reuses translated words, so `ask(t('removeName', { name }))` reads
 * "Remove Asha?" with Remove / Cancel buttons in the host's language.
 */
export function useConfirmRemove() {
  const tEdit = useTranslations('edit');
  const tDel = useTranslations('deleteInvite');
  return (title: string, body?: string, confirmLabel?: string) =>
    confirmDialog({
      title: /[?؟]$/.test(title) ? title : `${title}?`,
      body,
      confirmLabel: confirmLabel ?? tEdit('remove'),
      cancelLabel: tDel('cancel'),
      danger: true,
    });
}
