import { LegalPage, legalMetadata } from '@/features/legal/legal-page';
import { EN_ONLY, enterLocale, type LocaleParams } from '@/i18n/site-server';

export const metadata = legalMetadata('privacy');

export default async function Page({ params }: LocaleParams) {
  await enterLocale(params, EN_ONLY);
  return <LegalPage slug="privacy" />;
}
