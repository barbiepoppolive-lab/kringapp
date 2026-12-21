import { describe, it, expect } from 'vitest';
import { tx, setTxLang, dateLoc } from './tx';
import { V5_L } from './v5Strings';
describe('tx (22 Dec i18n)', () => {
  it('looks up words, templates and tables; Thai and English untouched', () => {
    V5_L.zh = { 'Hey {0}, look around': '嗨 {0}，看看', '{0}h {1}m left': '还剩 {0} 小时 {1} 分', 'Close': '关闭', '+{n} Rings!': '+{n} 个 Ring！' };
    setTxLang('zh');
    expect(tx('Close')).toBe('关闭');
    expect(tx('Hey Ploy, look around')).toBe('嗨 Ploy，看看');
    expect(tx('16h 59m left')).toBe('还剩 16 小时 59 分');
    expect(tx('+5 Rings!')).toBe('+5 个 Ring！');
    expect(tx('Nope (x)')).toBe('Nope (x)');
    expect(tx('{0}h {1}m left', 3, 4)).toBe('还剩 3 小时 4 分');
    const o = tx({ a: 'Close', f: (n: string) => `Hey ${n}, look around` });
    expect(o.a).toBe('关闭'); expect(o.f('Bo')).toBe('嗨 Bo，看看');
    expect(dateLoc()).toBe('zh-CN');
    setTxLang('th'); expect(tx('Close')).toBe('Close'); expect(dateLoc()).toBe('th-TH');
    setTxLang('en'); expect(tx('Close')).toBe('Close'); expect(dateLoc()).toBe('en-GB');
  });
});
