/**
 * 15 Dec 2026 — fixes from the Thai woman live test (AUDIT_15DEC/23_thai_user_test.md).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { d2JoinOn, setD2ForTest } from './d2Switch';
import { onbV2, helloV2 } from './onbV2';
import { VisitorLanding } from './VisitorLanding';
import { takeShellRefCard } from './landingShell';

describe('fix 1: invite landing speaks the daily race, with the friend’s name', () => {
  beforeEach(() => { try { localStorage.removeItem('kr8_d2_on'); } catch { /* */ } setD2ForTest(null); });
  afterEach(() => { setD2ForTest(null); });

  it('a first visit (no saved switch, no server answer yet) gets the daily wording', () => {
    expect(d2JoinOn()).toBe(true);
    expect(onbV2('en').prize).toBe('Win up to ฿150 every day · free');
    expect(onbV2('th').prize).toBe('รับสูงสุด ฿150 ทุกวัน · ฟรี');
    expect(helloV2('th').inH).not.toMatch(/1,200|ต่อสัปดาห์/);
  });
  it('the server’s answer still wins: switch off = the old wording (undo stays possible)', () => {
    setD2ForTest(false);
    expect(d2JoinOn()).toBe(false);
    expect(onbV2('en').prize).toContain('฿1,200 a week');
  });
  it('the join sheet: daily wording, the inviter’s first name, female voice in Thai', () => {
    const noop = () => undefined;
    const th = render(<VisitorLanding lang="th" proof={null} inviterName="Nut 🌟 Pattaya" onPeek={noop} onFallback={noop} onEmail={noop} />).container.textContent || '';
    expect(th).toContain('Nut ชวนคุณมาค่ะ');
    expect(th).toContain('เจอเพื่อนใหม่ในกรุงเทพฯ รับรางวัลทุกวันค่ะ');
    expect(th).toContain('รับสูงสุด ฿150 ทุกวัน · ฟรี');
    expect(th).not.toMatch(/สัปดาห์|1,200|฿60|ครับ/);
    const en = render(<VisitorLanding lang="en" proof={null} inviterName="Nut" onPeek={noop} onFallback={noop} onEmail={noop} />).container.textContent || '';
    expect(en).toContain('Nut invited you');
    expect(en).toContain('Make friends in Bangkok. Win prizes every day.');
    expect(en).toContain('Win up to ฿150 every day · free');
    expect(en).not.toMatch(/week|1,200|฿60/);
  });
  it('the plain-HTML landing has no weekly prize and asks kr8_ref_card for the friend’s name', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
    expect(html).not.toMatch(/1,200|฿60|ทุกสัปดาห์|every week/);
    expect(html).toContain('/rest/v1/rpc/kr8_ref_card');
    expect(html).toContain("' ชวนคุณมาค่ะ'");
  });
  it('the app reuses the plain landing’s kr8_ref_card answer once, for the same code only', async () => {
    const w = window as unknown as { __kr8RefCard?: unknown };
    w.__kr8RefCard = { code: 'k00019', p: Promise.resolve({ name: 'Nut', photo: null }) };
    expect(takeShellRefCard('OTHER')).toBeNull();
    const p = takeShellRefCard<{ name: string }>('K00019');
    expect(p).not.toBeNull();
    await expect(p).resolves.toMatchObject({ name: 'Nut' });
    expect(takeShellRefCard('K00019')).toBeNull();
  });
});
