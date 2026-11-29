import { MakerLanding, makerMetadata } from '@/features/makers/maker-landing';
import { EN_ONLY, enterLocale, type LocaleParams } from '@/i18n/site-server';

export const metadata = makerMetadata('invitation-website-maker');

export default async function Page({ params }: LocaleParams) {
  const locale = await enterLocale(params, EN_ONLY);
  return <MakerLanding slug="invitation-website-maker" locale={locale} />;
}
