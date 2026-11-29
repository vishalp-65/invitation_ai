import { MakerLanding, makerMetadata } from '@/features/makers/maker-landing';
import { enterLocale, type LocaleParams } from '@/i18n/site-server';

export async function generateMetadata({ params }: LocaleParams) {
  const { locale } = await params;
  return makerMetadata('invitation-card-maker', locale === 'hi' ? 'hi' : 'en');
}

export default async function Page({ params }: LocaleParams) {
  const locale = await enterLocale(params);
  return <MakerLanding slug="invitation-card-maker" locale={locale} />;
}
