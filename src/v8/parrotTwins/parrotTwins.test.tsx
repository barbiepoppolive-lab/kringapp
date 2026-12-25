import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
const mkTw = (n: number) => Array.from({ length: n }, (_, i) => ({ k: `${'abc'[i]}`.repeat(20), gender: i % 2 ? 'male' : 'female', area: 'Ari', who: 'local', interests: ['coffee'], online: true, chat: false, thumb: null }));
const resp = (n: number) => ({ ok: true, voted: true, need_gender: false, can_chat: true, day: '2026-12-09', pick: 'a', choice_en: 'Rooftop bar', choice_th: 'รูฟท็อปบาร์', total: n, twins: mkTw(Math.min(3, n)) });
vi.mock('../v5Live', () => ({ v5VoteTwins: vi.fn(), v5MyAura: vi.fn(async () => null) }));
vi.mock('../v5Kx', () => ({ kxSetGender: vi.fn() }));
import { v5VoteTwins } from '../v5Live';
import { VoteTwinsRow } from '../VoteTwins';
import { detectReply, questionTopic } from './detect';
import { LINES } from './lines';
import { newParrot, parrotReveal, parrotTurn, parrotsToShow, hiLeft, recordHi, markParrotMet, parrotMet, bkkDayKey } from './engine';
import { ParrotReveal } from './ParrotReveal';

const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };

describe('reply-type detector', () => {
  it.each([
    ['What made you pick it?', 'question'], ['where do you live', 'question'], ['คุณชื่ออะไร', 'question'], ['ชอบไหม', 'question'], ['ทำไมเลือกอันนี้', 'question'], ['อยู่ที่ไหนคะ', 'question'], ['กี่ขวบ', 'question'], ['ยังไงดี', 'question'],
    ['ok', 'short'], ['😂', 'short'], ['👍👍', 'short'], ['555', 'short'], ['ๆ', 'short'],
    ['hi', 'greeting'], ['Hello there!', 'greeting'], ['hey', 'greeting'], ['สวัสดีค่ะ', 'greeting'], ['หวัดดีครับ', 'greeting'],
    ['you are so cute', 'flirty'], ['wanna go on a date', 'flirty'], ['you must be beautiful', 'flirty'], ['น่ารักจัง', 'flirty'], ['สวยจัง', 'flirty'], ['เป็นแฟนกันไหม', 'flirty'], ['ขอเดทหน่อย', 'flirty'],
    ['you are stupid', 'rude'], ['shut up idiot', 'rude'], ['fuck this', 'rude'], ['ไอ้โง่', 'rude'], ['ควาย', 'rude'], ['เหี้ยอะไรเนี่ย', 'rude'],
    ['are you a bot?', 'bot'], ['is this AI', 'bot'], ['are you real?', 'bot'], ['เป็นบอทเหรอ', 'bot'], ['คนจริงรึเปล่า', 'bot'], ['เอไอใช่ไหม', 'bot'],
    ['my number is 0812345678', 'personal'], ['call 081 234 5678', 'personal'], ['โทร ๐๘๑๒๓๔๕๖๗๘', 'personal'], ['add me @mint_bkk', 'personal'], ['my line id is mint99', 'personal'], ['แอดไลน์นะ', 'personal'], ['ไอดีไลน์ mint', 'personal'], ['ขอเบอร์หน่อย', 'personal'], ['mint@gmail.com', 'personal'],
    ['I love rooftop bars with a view', 'normal'], ['ชอบดูวิวตอนเย็นๆ', 'normal'], ['Sukhumvit side mostly', 'normal'],
  ])('%s -> %s', (t, k) => { expect(detectReply(t)).toBe(k); });
  it('personal info beats everything (never echoed back); rude beats a question', () => {
    expect(detectReply('are you a bot? call me 0812345678')).toBe('personal');
    expect(detectReply('why are you so stupid?')).toBe('rude');
  });
  it('question topics', () => {
    expect(questionTopic('What is your name?')).toBe('name'); expect(questionTopic('how old are you')).toBe('age'); expect(questionTopic('how are you?')).toBe('how');
    expect(questionTopic('what do you do?')).toBe('job'); expect(questionTopic('where are you from?')).toBe('where'); expect(questionTopic('why did you pick it')).toBe('why');
    expect(questionTopic('ชื่ออะไร')).toBe('name'); expect(questionTopic('ทำไมเลือกอันนี้')).toBe('why'); expect(questionTopic('ทำงานอะไร')).toBe('job'); expect(questionTopic('ชอบไหม')).toBe('generic');
  });
});

describe('beat progression and reveal', () => {
  it('5 beats in order; each reply = reaction + the beat; the 5th is the tease and opens the reveal', () => {
    let st = newParrot('mango'); const outs = [];
    for (const m of ['Hi there', 'I love the view', 'What do you do?', 'haha nice', 'cool story']) { const t = parrotTurn(st, m, 'en', 'Rooftop bar', () => 0); outs.push(t); st = t.state; }
    expect(outs.map((o) => o.beat)).toEqual([1, 2, 3, 4, 5]);
    expect(outs.map((o) => o.reveal)).toEqual([false, false, false, false, true]);
    expect(outs[0].text).toContain('Hello, hello'); expect(outs[0].text).toContain('Rooftop bar too?');   // greeting reaction, then the hook
    expect(outs[1].text).toContain('peanuts');                                                                // beat 2 (curious)
    expect(outs[2].text.startsWith('I’m in entertainment')).toBe(true);                                       // a question is ANSWERED first, then beat 3 hint 1
    expect(outs[2].text).toContain('Bangkok from way higher');
    expect(outs[3].text).toContain('loud, green and dramatic');
    expect(outs[4].text).toContain('face reveal'); expect(st.done).toBe(true); expect(st.sent).toBe(5);
  });
  it('a question at beat 2 is answered before the curious question', () => {
    let st = newParrot('kaew'); st = parrotTurn(st, 'hi', 'en', 'Night market', () => 0).state;
    const t = parrotTurn(st, 'What is your name?', 'en', 'Night market', () => 0);
    expect(t.kind).toBe('question'); expect(t.text.startsWith('Me? Kaew')).toBe(true); expect(t.text).toContain('Night market');   // answer + {c} flavour in the beat
  });
  it('rude: sassy comeback, then straight to the reveal', () => {
    const t = parrotTurn(newParrot('kaew'), 'you are stupid', 'en', 'Rooftop bar', () => 0);
    expect(t.kind).toBe('rude'); expect(t.reveal).toBe(true); expect(t.state.done).toBe(true); expect(t.text).toContain('Rude. I’ve bitten people for less.'); expect(t.text).toContain('face reveal');
  });
  it('personal info is joke-dodged and never echoed; bot and short lines use the founder wording', () => {
    const p = parrotTurn(newParrot('mango'), 'my number is 0812345678 line id mint99', 'en', 'Rooftop bar', () => 0);
    expect(p.kind).toBe('personal'); expect(p.text).toContain('I can’t even hold a pen'); expect(p.text).not.toMatch(/0812345678|mint99/);
    expect(parrotTurn(newParrot('kaew'), 'are you a bot?', 'en', 'x', () => 0).text).toContain('Bot? Rude. 100% organic. Mostly feathers.');
    expect(parrotTurn(newParrot('kaew'), '😂', 'en', 'x', () => 0).text).toContain('Wow. Talkative.');
  });
  it('flirty is dodged, never flirted back', () => {
    for (const w of ['kaew', 'mango'] as const) { const t = parrotTurn(newParrot(w), 'you are so cute, date me', 'en', 'Rooftop bar', () => 0); expect(t.kind).toBe('flirty'); expect(t.reveal).toBe(false); expect(t.text).not.toMatch(/\b(love you|kiss|date me)\b/i); }
  });
  it('Thai: the app language, or what the member writes, picks the language', () => {
    const a = parrotTurn(newParrot('kaew'), 'hi', 'th', 'รูฟท็อปบาร์', () => 0); expect(a.text).toMatch(/ค่ะ/); expect(a.text).toContain('รูฟท็อปบาร์');
    const b = parrotTurn(newParrot('mango'), 'สวัสดีครับ', 'en', 'Rooftop bar', () => 0); expect(b.text).toMatch(/ครับ/); expect(b.text).not.toMatch(/[A-Za-z]{4,}.*[A-Za-z]{4,}/);
  });
  it('variants differ between plays', () => {
    const a = parrotTurn(newParrot('mango'), 'I like it', 'en', 'Night market', seq(0.99)).text; const b = parrotTurn(newParrot('mango'), 'I like it', 'en', 'Night market', seq(0)).text;
    expect(a).not.toBe(b);
  });
  it('reveal screen text carries the real number of hi left', () => {
    expect(parrotReveal('mango', 'en', 2, () => 0).hi).toBe('Your real twin is waiting, you’ve got 2 hi left today.');
    expect(parrotReveal('kaew', 'en', 1, () => 0).hi).toBe('Your real twin is waiting, you’ve got 1 hi left today.');
    expect(parrotReveal('kaew', 'en', 0, () => 0).hi).toMatch(/Come back tomorrow/);
    expect(parrotReveal('mango', 'th', 2, () => 0).hi).toContain('วันนี้ทักได้อีก 2 ครั้ง');
    expect(parrotReveal('mango', 'en', 2, () => 0).joke).toBe('Yes, a parrot. And yes, still better looking than most.');
    expect(parrotReveal('kaew', 'en', 2, () => 0).joke).toBe('Surprise. You picked the same as a parrot. Honestly? Great taste.');
  });
  it('reveal card: photo, joke, hi line; the back button always works', () => {
    const onBack = vi.fn(), onHi = vi.fn();
    const { unmount } = render(<ParrotReveal lang="en" who="mango" hiLeft={2} myPhoto={null} onBack={onBack} onHi={onHi} />);
    expect(document.querySelector('[data-parrot-photo]')).toBeTruthy(); expect(screen.getByText(/you’ve got 2 hi left today/)).toBeTruthy();
    fireEvent.click(screen.getByText('Say hi to a real twin')); fireEvent.click(screen.getByText('Back to my twins')); expect(onHi).toHaveBeenCalled(); expect(onBack).toHaveBeenCalled();
    unmount();
    const z = render(<ParrotReveal lang="en" who="kaew" hiLeft={0} myPhoto={null} onBack={onBack} onHi={onHi} />); expect(screen.queryByText('Say hi to a real twin')).toBeNull();
    z.unmount(); render(<ParrotReveal lang="en" who="kaew" hiLeft={2} real={0} myPhoto={null} onBack={onBack} onHi={onHi} />);   // 25 Dec: nobody real today, so nobody is "waiting"
    expect(screen.queryByText('Say hi to a real twin')).toBeNull(); expect(screen.queryByText(/real twin is waiting/)).toBeNull(); expect(screen.getByText('Back to my twins')).toBeTruthy();
  });
});

describe('lines file', () => {
  const all: string[] = [];
  for (const l of ['en', 'th'] as const) for (const w of ['kaew', 'mango'] as const) { const P = LINES[l][w]; P.beats.forEach((b) => all.push(...b)); Object.values(P.react).forEach((b) => all.push(...b)); Object.values(P.ans).forEach((b) => all.push(...b)); all.push(...P.rudeTail, ...P.reveal); }
  it('3-4 variants per beat for every parrot and language; never the banned Thai word', () => {
    for (const l of ['en', 'th'] as const) for (const w of ['kaew', 'mango'] as const) { LINES[l][w].beats.forEach((b) => expect(b.length).toBeGreaterThanOrEqual(3)); }
    expect(all.some((s) => s.includes('ลุ้น'))).toBe(false);
  });
  it('the vote option label is woven into the hooks (generic {c} flavour), Thai uses the right particles', () => {
    for (const l of ['en', 'th'] as const) for (const w of ['kaew', 'mango'] as const) expect(LINES[l][w].beats[0].filter((s) => s.includes('{c}')).length).toBeGreaterThanOrEqual(3);
    expect(LINES.th.kaew.beats.flat().some((s) => /ค่ะ|คะ/.test(s))).toBe(true); expect(LINES.th.mango.beats.flat().every((s) => !/ค่ะ|คะ/.test(s))).toBe(true);
    expect(LINES.th.mango.beats.flat().some((s) => /ครับ/.test(s))).toBe(true);
  });
  it('founder-approved lines are in', () => {
    const e = LINES.en.mango.beats.flat().concat(LINES.en.mango.reveal);
    for (const s of ['{c} too? Finally, someone with taste. Most people pick by accident.', 'My friends say I’m loud, green and dramatic. I call that a personality.', 'Okay, face reveal. Fair warning: I look better than I text.', 'Yes, a parrot. And yes, still better looking than most.']) expect(e).toContain(s);
    const k = LINES.en.kaew.beats.flat().concat(LINES.en.kaew.reveal);
    for (const s of ['I don’t really do selfies. My nose is a bit… curved.', 'Fun fact: I can say 3 words in Thai and 2 of them are my own name.', 'Surprise. You picked the same as a parrot. Honestly? Great taste.']) expect(k).toContain(s);
    expect(LINES.en.kaew.beats[0].some((s) => s.startsWith('Finally. I’ve been waiting all day. Literally on one leg.'))).toBe(true);
  });
});

describe('met once, hi limit, which parrots show', () => {
  beforeEach(() => { try { localStorage.clear(); } catch { /* */ } });
  it('met once per member per parrot (member-id key)', () => {
    expect(parrotMet('u1', 'kaew')).toBe(false); markParrotMet('u1', 'kaew'); expect(parrotMet('u1', 'kaew')).toBe(true); expect(parrotMet('u2', 'kaew')).toBe(false); expect(parrotMet('u1', 'mango')).toBe(false);
  });
  it('3+ real faces: ONE parrot, stable for the day; fewer than 3: both; met ones never come back', () => {
    expect(parrotsToShow('u1', 3, '2026-12-09').length).toBe(1);
    expect(parrotsToShow('u1', 3, '2026-12-09')).toEqual(parrotsToShow('u1', 14, '2026-12-09'));
    expect(parrotsToShow('u1', 2, '2026-12-09')).toEqual(['kaew', 'mango']); expect(parrotsToShow('u1', 0, '2026-12-09')).toEqual(['kaew', 'mango']);
    markParrotMet('u1', 'kaew'); expect(parrotsToShow('u1', 3, '2026-12-09')).toEqual(['mango']); expect(parrotsToShow('u1', 1, '2026-12-09')).toEqual(['mango']);
    markParrotMet('u1', 'mango'); expect(parrotsToShow('u1', 1, bkkDayKey())).toEqual([]);   // both met, one of them today: not twice a day
    expect(parrotsToShow('u1', 1, '2030-01-01').length).toBe(1); expect(parrotsToShow('u1', 0, '2030-01-01').length).toBe(1); expect(parrotsToShow('u1', 3, '2030-01-01')).toEqual([]);   // 25 Dec: a new day with few real faces, one parrot is ready again
    expect(parrotsToShow('u1', 0, '2030-01-02')[0]).not.toBe(parrotsToShow('u1', 0, '2030-01-01')[0]);   // and they take turns
    const picks = new Set(Array.from({ length: 40 }, (_, i) => parrotsToShow(`m${i}`, 5, '2026-12-09')[0])); expect(picks.size).toBe(2);   // spread across members
  });
  it('2 real hi a day; the inbox count and this phone count (same twin counted once)', () => {
    expect(hiLeft(0, 'u1')).toBe(2); expect(hiLeft(1, 'u1')).toBe(1); expect(hiLeft(2, 'u1')).toBe(0); expect(hiLeft(5, 'u1')).toBe(0);
    recordHi('u1', 'tokA'); recordHi('u1', 'tokA'); expect(hiLeft(0, 'u1')).toBe(1); recordHi('u1', 'tokB'); expect(hiLeft(0, 'u1')).toBe(0);
    expect(hiLeft(0, 'u2')).toBe(2);
    recordHi('u3', 'x', '2000-01-01'); expect(hiLeft(0, 'u3', bkkDayKey())).toBe(2);   // yesterday's count is gone
  });
});

describe('twin row with parrots', () => {
  const row = (extra: Record<string, unknown> = {}) => render(<VoteTwinsRow lang="en" L={(s) => s} area={(a) => a} onHi={() => {}} toast={() => {}} parrots={{ uid: 'u1', onParrot: onParrot }} {...extra} />);
  const onParrot = vi.fn();
  beforeEach(() => { try { localStorage.clear(); } catch { /* */ } onParrot.mockClear(); });
  it('3 real faces + ONE parrot card placed last, a blurred twin with no parrot tag', async () => {
    vi.mocked(v5VoteTwins).mockResolvedValue(resp(14) as never); row();
    await screen.findByText(/^Guess who picked .+ too$/);
    const cards = document.querySelectorAll('.tw-card'); expect(cards.length).toBe(4);
    const last = cards[3] as HTMLElement; expect(last.getAttribute('data-twin')).toMatch(/^parrot:/);
    // patch13 (tester fault D): never labelled like a real member (no Online now / Bangkok local / gender sign); a neutral line in its own voice
    expect(last.textContent).not.toMatch(/Bangkok local|Online now/); expect(last.querySelector('[data-twin-gender]')).toBeNull();
    expect(last.querySelector('.tw-pl')!.textContent).toMatch(/^Same pick\./); expect(last.textContent).not.toMatch(/parrot|kaew|mango|bird/i);
    expect((last.querySelector('.mys-f i') as HTMLElement).style.backgroundImage).toMatch(/media\/parrots\/twins\/(kaew|mango)_blur\.png/);
    fireEvent.click(last.querySelector('.tw-hi')!); expect(onParrot).toHaveBeenCalledTimes(1); expect(last.querySelector('.tw-hi')!.textContent).toBe('Say hi');
  });
  it('fewer than 3 real faces: both parrots', async () => {
    vi.mocked(v5VoteTwins).mockResolvedValue(resp(2) as never); row();
    await screen.findByText(/^Guess who picked .+ too$/);
    const cards = document.querySelectorAll('.tw-card'); expect(cards.length).toBe(4); expect(Array.from(cards).slice(2).map((c) => c.getAttribute('data-twin'))).toEqual(['parrot:kaew', 'parrot:mango']);
  });
  it('no real faces at all: just the two parrots (not the empty state)', async () => {
    vi.mocked(v5VoteTwins).mockResolvedValue({ ...resp(0), twins: [] } as never); row();
    await screen.findByText(/^Guess who picked .+ too$/);
    expect(document.querySelectorAll('.tw-card').length).toBe(2); expect(document.querySelector('#voteTwinsNone')).toBeNull();
    fireEvent.click(document.querySelector('.tw-card .tw-hi')!); expect(onParrot).toHaveBeenCalledTimes(1);
  });
  it('25 Dec: the button says Say hi, the count sits once under the deck; at 0 it says Come back tomorrow; parrot cards stay open', async () => {
    vi.mocked(v5VoteTwins).mockResolvedValue(resp(14) as never);
    const { unmount } = row({ hiLeft: 2 }); await screen.findByText(/^Guess who picked .+ too$/);
    expect(document.querySelector('.tw-card .tw-hi')!.textContent).toBe('Say hi'); expect(document.querySelector('#twinHiLeft')!.textContent).toBe('2 hi left today'); unmount();
    const r1 = row({ hiLeft: 1 }); await screen.findByText(/^Guess who picked .+ too$/); expect(document.querySelector('#twinHiLeft')!.textContent).toBe('1 hi left'); r1.unmount();
    row({ hiLeft: 0 }); await screen.findByText(/^Guess who picked .+ too$/);
    const b = document.querySelector('.tw-card .tw-hi') as HTMLButtonElement; expect(b.textContent).toBe('Come back tomorrow'); expect(b.disabled).toBe(true);
    const pb = document.querySelector('.tw-card[data-twin^="parrot:"] .tw-hi') as HTMLButtonElement; expect(pb.disabled).toBe(false); expect(pb.textContent).toBe('Say hi');
  });
  it('Thai: one language only', async () => {
    vi.mocked(v5VoteTwins).mockResolvedValue(resp(14) as never);
    render(<VoteTwinsRow lang="th" L={(s) => s} area={(a) => a} onHi={() => {}} toast={() => {}} hiLeft={1} parrots={{ uid: 'u1', onParrot }} />);
    await vi.waitFor(() => expect(document.querySelector('.tw-head h3')?.textContent).toMatch(/^ทายสิ ใครเลือก “.+” เหมือนคุณ$/));
    expect(document.querySelector('.tw-card .tw-hi')!.textContent).toBe('ทักทาย'); expect(document.querySelector('#twinHiLeft')!.textContent).toBe('ทักได้อีก 1 ครั้ง');
  });
  it('without the parrots prop nothing changes (old behaviour)', async () => {
    vi.mocked(v5VoteTwins).mockResolvedValue(resp(14) as never);
    render(<VoteTwinsRow lang="en" L={(s) => s} area={(a) => a} onHi={() => {}} toast={() => {}} />); await screen.findByText(/^Guess who picked .+ too$/);
    expect(document.querySelectorAll('.tw-card').length).toBe(3);
  });
});
