import { getLanguage } from '@cardai/shared';
import { useLocale } from 'next-intl';

/**
 * The reader's language for dates, with the digits every other number in the app uses. Without
 * this Marathi, Bengali and Urdu dates come in their own digits beside 1, 2, 3 elsewhere.
 */
export const useDateLocale = () => `${getLanguage(useLocale()).locale}-u-nu-latn`;
