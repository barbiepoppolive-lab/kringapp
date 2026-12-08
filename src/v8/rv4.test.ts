import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { mergeRules } from './revamp7';
import { rv7Tx } from './rv7Strings';

describe('round 9: outside growth rules from the server (m317)', () => {
  it('reach rows stay off until the server says so', () => {
    expect(mergeRules(null).reach.on).toBe(false);
    expect(mergeRules({ reach: { on: true, r1: 4, r5: 6, n5: 5, cap: 0, top: [12, 7, 4], friends3_n: 3, friends3: 30 } }).reach).toEqual(
      { on: true, r1: 4, r5: 6, n5: 5, cap: 0, top: [12, 7, 4], friends3_n: 3, friends3: 30 });
  });
  it('m317: every number is a config key, no daily cap by default, a spike flag instead', () => {
    const sql = readFileSync('supabase/migrations/m317_outside_growth.sql', 'utf8');
    for (const k of ['rv4_on', 'rv4_reach1', 'rv4_reach5', 'rv4_reach5_n', 'rv4_outside_day_cap', 'rv4_outside_spike', 'rv4_range_day_cap',
      'rv4_reach_top1', 'rv4_reach_top2', 'rv4_reach_top3', 'rv4_friends3_n', 'rv4_friends3_bonus']) expect(sql).toContain(`('${k}',`);
    expect(sql).toContain("('rv4_outside_day_cap', 0,");
    expect(sql).toContain("'reach_spike'");
  });
});

describe('round 10: reach wins it (m318)', () => {
  it('reach points come from config keys; LINE opens count in rv5 weeks; UNDO restores the old race', () => {
    const sql = readFileSync('supabase/migrations/m318_reach_wins.sql', 'utf8');
    for (const k of ['rv5_on', 'rv5_from', 'rv5_pts_view', 'rv5_pts_vheart', 'rv5_pts_friend']) expect(sql).toContain(`('${k}',`);
    expect(sql).toContain("if v_src = 'line' and not public.kr8_rv5_on()");
    const undo = readFileSync('supabase/migrations/m318_reach_wins_UNDO.sql', 'utf8');
    expect(undo).toContain('create or replace function public.kr8_rv_race(p_day date');
  });
  it('the rules feed turns the reach board on', () => {
    expect(mergeRules(null).rv5.on).toBe(false);
    expect(mergeRules({ rv5: { on: true, view: 1, vheart: 2, friend: 25 } }).rv5).toEqual({ on: true, view: 1, vheart: 2, friend: 25, min_friends: 4, active_days: 1 });   // 8 Dec: rv5.friend = the Rings an invite pays (invite.inviter 25, founder)
  });
});

describe('round 12: Rings back, no "prize ticket" term', () => {
  it('the weekly Rings fill toward the gate and turn full at it', async () => {
    const { ringsOf } = await import('./V7Earn');
    expect(ringsOf(33, 50)).toEqual({ have: 33, need: 50, full: false, pct: 66 });
    expect(ringsOf(72, 50)).toMatchObject({ have: 72, full: true, pct: 100 });   // round 13: 50 is a minimum, never a cap
    expect(ringsOf(null, 50)).toMatchObject({ have: 0, full: false });
  });
  it('member wording: Rings by name, never ticket / reach / views / visitor / outside', async () => {
    const { RV7_EN, RV7_TH, RV7_ZH, RV7_HI, RV7_JA, RV7_KO, rv7Tx } = await import('./rv7Strings');
    const keys = (Object.keys(RV7_EN) as (keyof typeof RV7_EN)[]).filter((k) => /^tk|^vhMe|^bd/.test(k) && k !== 'bdMeNext');
    expect(keys.filter((k) => /\b(views?|visitors?|outside|bonus|tickets?)\b|unlock prizes|give no Rings|don’t earn/i.test(RV7_EN[k]))).toEqual([]);
    for (const d of [RV7_TH, RV7_ZH, RV7_HI, RV7_JA, RV7_KO]) expect(keys.filter((k) => /ตั๋ว|ลุ้น|票|टिकट|チケット|티켓/.test(d[k]))).toEqual([]);
    const t = rv7Tx('en');
    expect(t('tkBar', 33, 50)).toBe('33/50 this week');   // round 21: the Rings icon sits next to it
    expect(t('tkFull', 62)).toBe('62 this week');
    expect(t('tkH1', 50, 4, 3)).toBe('A friend counts when they finish the Daily set once · bring 4 to join the weekly prize race');
    expect(t('bdToday')).toBe('Daily'); expect(rv7Tx('th')('bdToday')).toBe('รายวัน');
    expect(t('tkDayLine', '฿60 · ฿30 · ฿20')).toBe('Daily: most Rings wins ฿60 · ฿30 · ฿20');
    expect(rv7Tx('th')('tkBar', 33, 50)).toContain('33/50');
    const r = mergeRules({ rv5: { on: true, view: 1, vheart: 2, friend: 25 } }).rv5;
    expect(t('tkLine', 5, 1, r.friend)).toBe('Post a Reel = 5 · member heart = 1 · friend joins = 25');
  });
});

describe('round 13: the Sunday payout in ฿50 steps (m319)', () => {
  it('pays floor(balance / 50) * 50 once the balance is ฿100+, the rest stays saved', async () => {
    const { payoutSplit } = await import('./revamp7');
    expect(payoutSplit(130)).toEqual({ pay: 100, keep: 30 });
    expect(payoutSplit(170)).toEqual({ pay: 150, keep: 20 });
    expect(payoutSplit(90)).toEqual({ pay: 0, keep: 90 });
    expect(payoutSplit(100)).toEqual({ pay: 100, keep: 0 });
  });
  it('m319: config keys, one payout per member per Sunday, the Sunday job, member cash-out closed; UNDO restores m314', () => {
    const sql = readFileSync('supabase/migrations/m319_saved_payout_steps.sql', 'utf8');
    for (const k of ['rv_cashout_step', 'rv_payout_on']) expect(sql).toContain(`('${k}',`);
    expect(sql).toContain('amt := (bal / st) * st;');
    expect(sql).toContain("where kind = 'cashout' and day is not null");
    expect(sql).toContain("cron.schedule('kr8_saved_payout', '9 17 * * 0'");
    expect(sql).toContain("raise exception 'KR8_AUTO_PAYOUT'");
    const undo = readFileSync('supabase/migrations/m319_saved_payout_steps_UNDO.sql', 'utf8');
    expect(undo).toContain("insert into public.kr8_saved_ledger (member_id, delta_thb, kind, prize_id, is_test) values (uid, -bal, 'cashout', pid, t);");
    expect(undo).toContain("cron.unschedule('kr8_saved_payout')");
  });
  it('member wording: no "doesn\'t earn Rings" lines (visitor rule lives in Fair play)', async () => {
    const { RV7_EN } = await import('./rv7Strings');
    expect(RV7_EN.backOnly).toBe('Only members can back answers');
    const soi = readFileSync('src/v8/V7Soi.tsx', 'utf8');
    expect(soi).not.toContain("t('visitorsAsk')"); expect(soi).not.toContain("t('likedV')");
  });
});

describe('round 13b: the older Me / Rewards goal line', () => {
  it('under 50: "N more Rings to qualify · no limit"; at 50+: "Qualified ✓ · keep going"; never ลุ้น', async () => {
    const { goalLine, RV7_TH, RV7_ZH, RV7_HI, RV7_JA, RV7_KO } = await import('./rv7Strings');
    expect(goalLine('en', 33, 50)).toBe('17 more Rings to climb · no limit');
    expect(goalLine('en', 62, 50, { rings: 70, rank: 3 })).toBe('Keep climbing · no limit');
    expect(goalLine('th', 33, 50)).toBe('อีก 17 ริงเพื่อไต่อันดับ · เก็บได้ไม่จำกัด');
    for (const d of [RV7_TH, RV7_ZH, RV7_HI, RV7_JA, RV7_KO]) for (const k of ['gateTo', 'gate', 'gateOpen', 'hwH1V'] as const) expect(d[k]).not.toMatch(/ลุ้น|解锁|ปลดล็อก/);
  });
});

describe('round 13c: one clean line per leaderboard row', () => {
  it('no "N more to pass" line and no progress bar on rows', () => {
    const src = readFileSync('src/v8/V7ReachBoard.tsx', 'utf8');
    expect(src).not.toContain("t('bdPass'"); expect(src).not.toContain('rb7-bar');
  });
});

describe('round 13c: TAGTHAi at the end of Treasure', () => {
  it('the TAGTHAi pass card sits under the last curated rail and above the footer, sponsored, new tab', () => {
    const src = readFileSync('src/v8/DealsHome.tsx', 'utf8');
    const a = src.indexOf('id="trTagthai"'); const rail = src.lastIndexOf('<Dots n={evs.length}'); const foot = src.indexOf('className="dh-foot"');
    expect(a).toBeGreaterThan(rail); expect(a).toBeLessThan(foot);
    const trip = readFileSync('src/v8/V5Trip.tsx', 'utf8');
    expect(trip).toContain('export function TripFeature'); expect(trip).toContain('rel="noopener noreferrer sponsored"'); expect(trip).toContain('target="_blank"');
  });
});

describe('round 14: phone audit fixes', () => {
  it('points wording, example adds up, payout as TrueMoney code, no ลุ้น / ฿1,600, Daily set +3', async () => {
    const { rv7Tx, RV7_TH, RV7_EN } = await import('./rv7Strings');
    const t = rv7Tx('en');
    expect(t('tkEx', 12, 3, 18, '฿30', 50, 6, 2)).toBe('Fah: 18 Rings today → #2, ฿30');
    expect(t('tkPeopleL', 2, 12)).toBe('2 Rings today · #12');
    expect(rv7Tx('th')('svAuto', '฿90', '฿100', '฿50')).toBe('ยอดรางวัล ฿90 · โอนเป็นโค้ด TrueMoney ทุกคืนวันอาทิตย์ · ครบ ฿100 รับทีละ ฿50');
    expect(Object.values(RV7_TH).join(' ')).not.toMatch(/ลุ้น|จ่ายคืน/);
    expect(RV7_EN.totR4).toContain('+3 Rings');
    for (const f of ['MeV2.tsx', 'onbV2.tsx', 'onbFun.tsx', 'VisitorMe.tsx', 'travStrings.ts', 'V5InviteWelcome.tsx', 'V5Unverified.tsx']) {
      const src = readFileSync('src/v8/' + f, 'utf8'); expect(src, f).not.toMatch(/ลุ้น|฿1,600/);
    }
  });
});

describe('round 17: weekly gate 50 Rings + 4 friends (m320), prize ranges end at the last non-zero prize', () => {
  it('ranges skip zero prizes; the gate wording; m320 config + no pass-down patch', async () => {
    const { paidPrizes, mergeRules } = await import('./revamp7');
    expect(paidPrizes([1200, 550, 400, 300, 200, 150, 100, 100, 0, 0]).slice(-1)[0]).toBe(100);
    expect(mergeRules(null).rv5.min_friends).toBe(4);
    const { rv7Tx } = await import('./rv7Strings');
    expect(rv7Tx('en')('tkWeekLine', '฿1,200 → ฿100')).toBe('Most Rings wins ฿1,200 → ฿100');
    expect(rv7Tx('en')('tkNeedF', 2)).toBe('needs 2 more active friends');
    const sql = readFileSync('supabase/migrations/m320_week_friends_gate.sql', 'utf8');
    expect(sql).toContain("('rv_week_min_friends', 4,");
    expect(sql).toContain('and public.kr8_week_qualifies(r.rings, public.kr8_week_friends(r.member_id, w0), flr, w0)');
  });
});

describe('round 19: in-app FAQ answers match the live rules', () => {
  it('numbers come from the rules config; no old rules left', async () => {
    const rv = await import('./revamp7');
    const spy = (rv as unknown as { rv7On: () => boolean });
    const { faqAnswer, HELP_FAQS, RV7_FAQ } = await import('./helpFaq');
    void spy;
    const ids = Object.keys(RV7_FAQ);
    const all = ids.map((id) => `${RV7_FAQ[id].aEn} ${RV7_FAQ[id].aTh}`).join(' ');
    expect(all).not.toMatch(/Connector|คอนเนค|ลุ้น|฿1,600|cash out|link opens give no Rings/i);
    const f = { ...HELP_FAQS[0], id: 'prize_win', aEn: RV7_FAQ.prize_win.aEn, aTh: RV7_FAQ.prize_win.aTh };
    const en = faqAnswer(f, false, { prize_1: 1200, prize_2: 550, prize_3: 400, prize_4: 300, prize_5: 200, prize_6: 150, prize_7: 100, prize_8: 100, prize_9: 0, prize_10: 0, min_rings_for_paid_seat: 50 });
    expect(en).toContain('most Rings earned today wins ฿60 / ฿30 / ฿20');
    expect(en).toContain('฿1,200 → ฿100');
    expect(en).toContain('friends who joined with your link and stay active');
    expect(en).not.toMatch(/points?\b/);
    expect(en).toContain('from ฿100, in ฿50 steps');
    const r = { ...HELP_FAQS[0], id: 'rings_what', aEn: RV7_FAQ.rings_what.aEn, aTh: RV7_FAQ.rings_what.aTh };
    const t = faqAnswer(r, false, { rv_post_photo: 2, rv_daily_set: 3 });
    expect(t).toContain('a photo +2'); expect(t).toContain('Daily set +3'); expect(t).toContain('a friend joins with your link +25 each');
  });
});

describe('round 20: a friend counts once active (joined + face check + Kring on 3 days)', () => {
  it('six languages carry the active-friends lines; Thai reads naturally', () => {
    expect(rv7Tx('en')('tkActLine', 3)).toBe('A friend counts after one Daily set');
    expect(rv7Tx('th')('tkActLine', 3)).toBe('เพื่อนจะนับเมื่อทำภารกิจรายวันครบ 1 ครั้ง');
    expect(rv7Tx('en')('tkFrSub', 3)).toBe('friends count after one Daily set');
    expect(rv7Tx('en')('tkOnWay', 2)).toBe('2 on their way');
    expect(rv7Tx('en')('tkNeedRF', 5, 2)).toBe('needs 5 more Rings · 2 more active friends');
    for (const l of ['zh', 'hi', 'ja', 'ko'] as const) {
      expect(rv7Tx(l)('tkActLine', 3)).toBeTruthy();
      expect(rv7Tx(l)('tkH1', 50, 4, 3)).toContain('4');
    }
  });
  it('m321: config, weekly count at activation, daily unchanged, UNDO restores m320', () => {
    const m = readFileSync('supabase/migrations/m321_active_friends.sql', 'utf8');
    expect(m).toContain("'rv_friend_active_days'");
    expect(m).toMatch(/function public\.kr8_friend_active_at/);
    expect(m).toContain("'friends_pending'");
    const u = readFileSync('supabase/migrations/m321_active_friends_UNDO.sql', 'utf8');
    expect(u).toMatch(/drop function if exists public\.kr8_friend_active_at/);
  });
});

describe('round 21: less text, parrot sheets, the daily list, task-day friends (m322)', () => {
  it('This week line is the prize range only; the gate is icons; six-language sheet strings', () => {
    expect(rv7Tx('en')('tkWeekLine', '฿1,200 → ฿100')).toBe('Most Rings wins ฿1,200 → ฿100');
    expect(rv7Tx('th')('tkH1', 50, 4, 3)).toBe('เพื่อนจะนับเมื่อทำภารกิจรายวันครบ 1 ครั้ง · ชวนเพื่อน 4 คน เพื่อมีสิทธิ์รับรางวัลรายสัปดาห์');
    expect(rv7Tx('th')('shQ1', 50, 4, 3)).not.toMatch(/ครับ|ค่ะ/);   // 8 Dec: no gender-marked particle
    expect(rv7Tx('th')('shQ2', 3)).not.toMatch(/ครับ|ค่ะ/);
    expect(rv7Tx('en')('shWEx', '฿130', '฿100', '฿30')).toBe('฿130 saved → ฿100 code now · ฿30 stays saved');
    for (const l of ['en', 'th', 'zh', 'hi', 'ja', 'ko'] as const) for (const k of ['shQT', 'shET', 'shWT', 'shQBtn', 'shEBtn', 'shWBtn', 'tkPtsS'] as const) expect(rv7Tx(l)(k)).toBeTruthy();
  });
  it('m322: Daily set task days inside one week, no spill-over; the daily list shows everyone active', () => {
    const m = readFileSync('supabase/migrations/m322_round21.sql', 'utf8');
    expect(m).toMatch(/reason = 'daily_set'/);
    expect(m).toMatch(/between public\.kr8_bkk_day\(p_w0\) and public\.kr8_bkk_day\(p_w0\) \+ 6/);
    expect(m).toContain('coalesce(rt.n, 0) desc');
    expect(m).toContain("'rt', coalesce(r.rt, 0)");
    const u = readFileSync('supabase/migrations/m322_round21_UNDO.sql', 'utf8');
    expect(u).toMatch(/drop function if exists public\.kr8_friend_active_in/);
    expect(u).toContain('r.rk <= 10');
  });
});

describe('round 22: Soi auto-translate (m323)', () => {
  it('kind s for Soi posts, on-save trigger branch, own daily cap; the edge function knows kind s; six-language switch words', () => {
    const m = readFileSync('supabase/migrations/m323_soi_translate.sql', 'utf8');
    expect(m).toContain("array['q','qd','a','b','o','r','c','s']");
    expect(m).toContain("'soi_daily_total', 400");
    expect(m).toMatch(/new\.kind = 'soi'/);
    expect(m).not.toMatch(/eyJ|service_role|sk-[A-Za-z0-9]{10}/);
    const f = readFileSync('supabase/functions/kr8-ask-translate/index.ts', 'utf8');
    expect(f).toContain('kind=eq.soi'); expect(f).toContain('soi_daily_total');
    const soi = readFileSync('src/v8/V7Soi.tsx', 'utf8');
    expect(soi).toContain('kind="s"'); expect(soi).toContain('kind="q"'); expect(soi).toContain('kind="a"');
    for (const l of ['en', 'th', 'zh', 'hi', 'ja', 'ko'] as const) expect(rv7Tx(l)('trOrig')).toBeTruthy();
    expect(rv7Tx('th')('trOrig')).toBe('ดูต้นฉบับ');
  });
});

describe('round 21b: a prize at every prize position; auto-update', () => {
  it('weekly 1-8 and daily 1-3 always show the baht pill (🔒 dim until qualified, ✓ once qualified); new shell cache', () => {
    const b = readFileSync('src/v8/V7ReachBoard.tsx', 'utf8');
    expect(b).toContain("const prizeOf = (x: ReachRow) => (x.thb > 0 ? baht(x.thb) : null);");
    expect(b).toContain("rb7-pill ${soft(x) ? 'out' : 'fill'}");   // 8 Dec: filled for everyone, only my own unfinished row is the outline; no locks
    const v = readFileSync('src/v8/V7Board.tsx', 'utf8');
    expect(v).toContain('rules.race.top_thb[r.rank - 1]');
    expect(readFileSync('public/sw.js', 'utf8')).toContain("const SHELL = 'kring-shell-v13'");
    expect(rv7Tx('th')('updPill')).toBe('มีเวอร์ชันใหม่ · แตะเพื่อรีเฟรช');
  });
});

describe('round 23: ONE number, Kring Rings (m324)', () => {
  it('no points words in any app language; m324 ranks by Rings and tops a new friend up to 25', () => {
    for (const l of ['en', 'th', 'zh', 'hi', 'ja', 'ko'] as const) for (const k of ['pts', 'tkDayLine', 'tkWeekLine', 'tkPeopleL', 'shET', 'shW1', 'bdHowPts', 'bdDayHead', 'bdWeekHead'] as const)
      expect(rv7Tx(l)(k, 1, 2, 3)).not.toMatch(/points?|pts|แต้ม|积分|पॉइंट|ポイント|점수/);
    const m = readFileSync('supabase/migrations/m324_rings_board.sql', 'utf8');
    expect(m).toContain('order by t.rings desc, t.last_at asc nulls last');
    expect(m).toContain("'invite_bonus'");
    expect(m).toContain('create or replace function public.kr8_rings_window');
    expect(m).toContain('create or replace function public.kr8_board_friends');
    expect(m).toContain("update public.kr8_rings_config set value = 1 where key = 'rv_race_top_min'");
    expect(readFileSync('src/v8/VoteTwins.tsx', 'utf8')).toContain("boxR: 'คนละ +3 ริง'");
  });
});

describe('round 24: junk and duplicate Reels (m326)', () => {
  it('same clip hidden, Rings after the check, hide-all, junk strikes, one-tap Hide link + admin #hide route', () => {
    const m = readFileSync('supabase/migrations/m326_reel_dupes.sql', 'utf8');
    expect(m).toContain('create trigger kr8_reel_dup_prints after insert on public.kr8_reel_prints');
    expect(m).toContain("if p.kind = 'reel' and not public.kr8_reel_pay_ok(p.id) then return 0; end if;");
    expect(m).toContain('create trigger kr8_reel_copies after update of status, hidden, feed_off');
    expect(m).toContain("v_status := case when approved_n >= 3 and hidden_n < 2 then 'approved' else 'pending' end;");
    expect(m).toContain("admin.html#hide/");
    const a = readFileSync('src/venue/adminApp.ts', 'utf8');
    expect(a).toContain("if (a === 'hide' && b) return void hideView(b);");
  });
});

describe('round 25: This week headline from config, friends never framed as 4', () => {
  it('headline, 👥 N, unlimited friend reward first', () => {
    expect(rv7Tx('en')('bdWeekHead', '฿3,000', 8)).toBe('This week’s ฿3,000 has 8 names on it. Is one yours?');
    expect(rv7Tx('th')('bdWeekHead', '฿3,000', 8)).toBe('฿3,000 สัปดาห์นี้มีชื่อ 8 คน ชื่อคุณอยู่ในนั้นไหม?');
    for (const l of ['en', 'th', 'zh', 'hi', 'ja', 'ko'] as const) { expect(rv7Tx(l)('bdWeekHead', '฿3,000', 8)).not.toMatch(/4/); expect(rv7Tx(l)('bdEvery', 25)).toContain('+25'); expect(rv7Tx(l)('hcFriendA', 25)).toContain('+25'); }
    const b = readFileSync('src/v8/V7Board.tsx', 'utf8');
    expect(b).toContain('kind="week" prizes={wp5}');   // v4: the hero shows the whole pot from config (the one-line headline is gone)
    const r = readFileSync('src/v8/V7ReachBoard.tsx', 'utf8');
    expect(r).toContain('lb8-step');   // 8 Dec: stepped podium, no friend text on rows, no emoji
    expect(r).not.toContain('[0, 1, 2, 3].map');
    expect(readFileSync('supabase/migrations/m327_board_friends_n.sql', 'utf8')).toContain("'n', x.n");
  });
});
