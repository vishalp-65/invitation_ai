import { MakerLanding, makerMetadata } from '@/features/makers/maker-landing';
import { EN_ONLY, enterLocale, type LocaleParams } from '@/i18n/site-server';

export const metadata = makerMetadata('e-invitation-card-maker');

export default async function Page({ params }: LocaleParams) {
  const locale = await enterLocale(params, EN_ONLY);
  return <MakerLanding slug="e-invitation-card-maker" locale={locale} />;
}
