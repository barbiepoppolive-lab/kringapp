/** The Weekly 50 prize's ONE name everywhere in the app (founder 30 Nov). Change it here only. */
import { tx } from './tx';
export const RISING_NAME = { th: 'ล่า 50 ริง', en: 'Rising 50' } as const;
/** patch13 (founder 15 Dec, 14:11 IST): "We have only daily rewards now" - Rising 50 is off everywhere a member can see it.
 *  Prizes already won (kind 'weekly50') still show in My prizes / History with their old label. */
export const RISING50_ON = false;
export const risingName = (lang: string): string => (lang === 'th' ? RISING_NAME.th : tx(RISING_NAME.en));
