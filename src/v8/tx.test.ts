import { describe, it, expect } from 'vitest';
import { tx, setTxLang, dateLoc } from './tx';
import { V5_L } from './v5Strings';
describe('tx (22 Dec i18n)', () => {
  it('looks up words, templates and tables; Thai and English untouched', () => {
    V5_L.zh = { 'Hey {0}, look around': '嗨 {0}，看看', '{0}h {1}m left': '还剩 {0} 小时 {1} 分', 'Close': '关闭', 'Your {0}': '你的 {0}', 'Say hi to {0}': '向 {0} 打招呼', 'Say hi to {0}, who invited you': '和邀请你的 {0} 打个招呼', '+{n} Rings!': '+{n} 个 Ring！' };
    setTxLang('zh');
    expect(tx('Close')).toBe('关闭');
    expect(tx('Hey Ploy, look around')).toBe('嗨 Ploy，看看');
    expect(tx('16h 59m left')).toBe('还剩 16 小时 59 分');
    expect(tx('+5 Rings!')).toBe('+5 个 Ring！');
    expect(tx('Nope (x)')).toBe('Nope (x)');
    // 22 Dec QA: a line with no translation stays whole English, never half and half; the most exact line wins
    expect(tx('Your turn: one post or heart and you’re racing.')).toBe('Your turn: one post or heart and you’re racing.');
    expect(tx('Your Reel')).toBe('你的 Reel');
    expect(tx('Say hi to Jaaaa, who invited you')).toBe('和邀请你的 Jaaaa 打个招呼');
    expect(tx('Say hi to Happy Linn Linn')).toBe('向 Happy Linn Linn 打招呼');
    expect(tx('{0}h {1}m left', 3, 4)).toBe('还剩 3 小时 4 分');
    const o = tx({ a: 'Close', f: (n: string) => `Hey ${n}, look around` });
    expect(o.a).toBe('关闭'); expect(o.f('Bo')).toBe('嗨 Bo，看看');
    expect(dateLoc()).toBe('zh-CN');
    setTxLang('th'); expect(tx('Close')).toBe('Close'); expect(dateLoc()).toBe('th-TH');
    setTxLang('en'); expect(tx('Close')).toBe('Close'); expect(dateLoc()).toBe('en-GB');
  });
});
