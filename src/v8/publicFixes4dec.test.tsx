// Public fixes (4 Dec 2026, visual audit): image retry URLs, the plain-HTML landing hand-over, "You're in" next step, no raw "#—",
// one face-check number, messages next to their box.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { bustUrl } from './imgRetry';
import { shellUp, takeShellTap } from './landingShell';
import { JoinedMoment } from './onbFun';
import { V5MintSheet } from './V5KxCard';
import { V5_L, KX_L } from './v5Strings';

const L = (en: string) => en;
const Lf = (en: string, a: string, b = '') => en.replace('{0}', a).replace('{1}', b);
afterEach(() => cleanup());

describe('bug 1: failed landing photos are tried again with a fresh URL', () => {
  it('adds one retry marker, replaces an old one, never touches data: URLs', () => {
    expect(bustUrl('/app/media/places/a.jpg', 1)).toBe('/app/media/places/a.jpg?kr_r=1');
    expect(bustUrl('/app/media/places/a.jpg?kr_r=1', 2)).toBe('/app/media/places/a.jpg?kr_r=2');
    expect(bustUrl('https://x.test/p.jpg?token=abc', 3)).toBe('https://x.test/p.jpg?token=abc&kr_r=3');
    expect(bustUrl('data:image/jpeg;base64,AAAA', 2)).toBe('data:image/jpeg;base64,AAAA');
  });
});

describe('bug 2: the plain-HTML landing', () => {
  it('index.html carries the landing shell before the app, with the prize and no member numbers', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
    expect(html).toContain('id="kr-shell"');
    expect(html.indexOf('id="kr-shell"')).toBeLessThan(html.indexOf('src="/src/v6/main.tsx"'));
    // 15 Dec (Thai tester): the daily race, never the old weekly prize
    expect(html).toContain('Win up to ฿150 every day · free');
    expect(html).toContain('รับสูงสุด ฿150 ทุกวัน · ฟรี');
    expect(html).not.toMatch(/฿1,200|฿60 |ต่อสัปดาห์|every week/);
    expect(html).not.toMatch(/joined|votes today|เข้าร่วมแล้ว \d|Bangkok twin|แฝดกรุงเทพ/);
    // 8 Dec revamp: one promise + the prize + one small consent line (no vote pitch)
    expect(html).toContain('Make friends in Bangkok. Win prizes every day.'); expect(html).toContain('เจอเพื่อนใหม่ในกรุงเทพฯ รับรางวัลทุกวันค่ะ');
    expect(html).toContain('id="ksFine"'); expect(html).not.toMatch(/ลุ้น|แต้ม/);
  });
  it('a tap on the plain landing is handed over once', () => {
    const el = document.createElement('div'); el.id = 'kr-shell'; document.body.appendChild(el);
    expect(shellUp()).toBe(true);
    (window as unknown as { __kr8ShellTap?: string }).__kr8ShellTap = 'email';
    expect(takeShellTap()).toBe('email');
    expect(takeShellTap()).toBeNull();
    el.remove();
    expect(shellUp()).toBe(false);
  });
});

describe('bug 6: "You\'re in" has a clear next step', () => {
  it('EN: Play today’s This or That + Watch Reels', () => {
    const onTot = vi.fn(), onFeed = vi.fn();
    render(<JoinedMoment lang="en" sent="Hello sent to Mai 👋" prize="Win up to ฿1,200 a week + ฿60 a day · free" onTot={onTot} onFeed={onFeed} />);
    fireEvent.click(document.getElementById('joinedTot')!); fireEvent.click(document.getElementById('joinedFeed')!);
    expect(onTot).toHaveBeenCalledTimes(1); expect(onFeed).toHaveBeenCalledTimes(1);
    expect(document.getElementById('joinedIn')!.textContent).toContain('Play today’s This or That');
  });
  it('TH: Thai only', () => {
    render(<JoinedMoment lang="th" sent="ส่งคำทักทายถึง มะลิ แล้ว" prize="รับรางวัลสูงสุด ฿1,200" onTot={() => undefined} onFeed={() => undefined} />);
    expect(document.getElementById('joinedIn')!.textContent).not.toMatch(/[A-Za-z]{3,}/);
  });
});

describe('bug 7: never a raw "#—"', () => {
  it('no member number yet: no corner number and no "Bangkok local #" line', () => {
    render(<V5MintSheet L={L} Lf={Lf} card={null} uiLang="en" onSaved={() => undefined} onClose={() => undefined} toast={() => undefined} onAfter={() => undefined} harnessMinted={{ no: null, name: 'Mai' }} />);
    expect(document.getElementById('kxMinted')!.textContent).not.toContain('#—');
    expect(document.querySelector('.kx-mt-st')).toBeNull();
  });
  it('with a number: the locked "level + ID" stays on the card', () => {
    render(<V5MintSheet L={L} Lf={Lf} card={null} uiLang="en" onSaved={() => undefined} onClose={() => undefined} toast={() => undefined} onAfter={() => undefined} harnessMinted={{ no: 822, name: 'Mai' }} />);
    expect(document.querySelector('.kx-id')!.textContent).toBe('#00822');
  });
});

describe('bug 12: one face-check number everywhere', () => {
  it('no 5- or 20-second face-check copy is left (EN and TH)', () => {
    const all = JSON.stringify({ ...V5_L.th, ...KX_L.th });
    expect(all).not.toMatch(/(?<![\d])(5|20)[- ]second face/);
    expect(all).not.toMatch(/(สแกนหน้า|ยืนยันตัวตนใน|ยืนยันใบหน้า|ตรวจใบหน้า) (5|20) วิ/);
    expect(V5_L.th['Verify in 10 seconds']).toBe('ยืนยันตัวตนใน 10 วินาที');
  });
});
