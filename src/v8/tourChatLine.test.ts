/** 22 Dec: the chat line of the welcome tour (and of the website's chat slide) speaks to ITS reader. In Chinese / Hindi / Japanese / Korean
 *  the member types in their own language and the Thai friend reads it in Thai; English and Thai are exactly as they were. */
import { afterEach, describe, expect, it } from 'vitest';
import { setTxLang } from './tx';
import { tourUtts } from './tourScript';

const line = (lang: string) => { setTxLang(lang); return tourUtts(lang, 'traveller', 'people')[0].t; };
afterEach(() => setTxLang('en'));

describe('tour chat line per language', () => {
  it('English and Thai are unchanged', () => {
    expect(line('en')).toBe('You type in Thai, they read it in English.');
    expect(line('th')).toBe('คุณพิมพ์ไทย เขาอ่านเป็นอังกฤษครับ');
  });
  it('zh / hi / ja / ko: own language in, Thai out (same words as the home pages)', () => {
    expect(line('zh')).toBe('你用中文打字，对方看到的是泰语。');
    expect(line('hi')).toBe('आप हिंदी में लिखते हैं, वो थाई में पढ़ते हैं।');
    expect(line('ja')).toBe('あなたが日本語で打つと、相手はタイ語で読める。');
    expect(line('ko')).toBe('한국어로 쓰면 상대는 태국어로 읽어요.');
  });
});
