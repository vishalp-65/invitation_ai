import { MakerLanding, makerMetadata } from '@/features/makers/maker-landing';
import { EN_ONLY, enterLocale, type LocaleParams } from '@/i18n/site-server';

export const metadata = makerMetadata('ecard-maker');

export default async function Page({ params }: LocaleParams) {
  await enterLocale(params, EN_ONLY);
  return <MakerLanding slug="ecard-maker" />;
}
