import { tx } from './tx';
/** 9 Dec balanced v2: the short lines. Thai mode Thai only, every other language English. Longer text moved behind (i) or into How to win / Help. */
const S = {
  alH: { en: 'Prize alerts', th: 'แจ้งเตือนรางวัล' },
  alBtn: { en: 'Turn on', th: 'เปิดเลย' },
  hearts: { en: '{0} hearts this week', th: 'หัวใจสัปดาห์นี้ {0}' },
  heart1: { en: '1 heart this week', th: 'หัวใจสัปดาห์นี้ 1' },
  paid: { en: 'Paid Sundays as TrueMoney', th: 'จ่ายทุกวันอาทิตย์เป็น TrueMoney' },
  needs: { en: 'Needs {0} Rings', th: 'ต้องมี {0} ริง' },
  left: { en: '{0} of {1} left', th: 'เหลือ {0} จาก {1}' },
  raceRow: { en: 'Daily race #{0}: +฿{1} won', th: 'แข่งรายวันอันดับ {0}: +฿{1}' },
} as const;
export const b9 = (lang: string) => (k: keyof typeof S, ...a: (string | number)[]): string =>
  a.reduce<string>((o, v, i) => o.replace(`{${i}}`, String(v)), lang === 'th' ? S[k].th : tx(S[k].en));
