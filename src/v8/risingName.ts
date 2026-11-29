/** The Weekly 50 prize's ONE name everywhere in the app (founder 30 Nov). Change it here only. */
export const RISING_NAME = { th: 'ล่า 50 ริง', en: 'Rising 50' } as const;
export const risingName = (lang: string): string => (lang === 'th' ? RISING_NAME.th : RISING_NAME.en);
