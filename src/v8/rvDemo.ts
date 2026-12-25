// @ts-nocheck
/**
 * Revamp demo site (VITE_RV_DEMO=1 builds only, never production): a fetch interceptor that answers every Supabase call from the QA
 * mock data (API.md v4) with the revamp switch on, plus a floating "Member · Visitor · Signed out" toggle. Writes succeed locally.
 * Nothing leaves the phone: every non-same-origin fetch gets an empty answer.
 */
import { mocks, UIDM, UIDV, demoLang } from './rvDemoData';
import { rv7Tx } from './rv7Strings';

const KEY = 'rvdemo_who';
type Who = 'member' | 'visitor' | 'out';

function b64(o: unknown) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
function session(uid: string, provider: string, name: string) {
  const exp = Math.floor(Date.now() / 1000) + 86400 * 30;
  const jwt = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: uid, role: 'authenticated', aud: 'authenticated', exp, email: 'demo@kringapp.com', session_id: 'demo' }) + '.DEMO';
  const user = { id: uid, aud: 'authenticated', role: 'authenticated', email: 'demo@kringapp.com', email_confirmed_at: '2026-11-20T10:00:00Z', app_metadata: { provider }, user_metadata: { full_name: name }, created_at: '2026-11-20T10:00:00Z', identities: [] };
  return { access_token: jwt, token_type: 'bearer', expires_in: 86400 * 30, expires_at: exp, refresh_token: 'demo', user };
}
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });

export function rvDemoInstall(): void {
  let who: Who = 'member';
  try { localStorage.setItem('kr8_lvl10_max', '9'); } catch { /* */ }   // no level-up sheet over the first screen of a demo
  try { const w = localStorage.getItem(KEY); if (w === 'visitor' || w === 'out') who = w; } catch { /* */ }
  // 8 Dec QA: ?demo_state=unread|inapp|sendline|camdenied opens the screens testers could not reach (demo builds only)
  let dstate = ''; try { dstate = new URLSearchParams(location.search).get('demo_state') || ''; } catch { /* */ }
  if (dstate === 'inapp') {
    who = 'out';   // the sign-in sheet shows "Trouble signing in?" inside LINE / Instagram app browsers
    try { Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.2.0', configurable: true }); } catch { /* */ }
  }
  if (dstate === 'camdenied') {
    try { const md = navigator.mediaDevices || ({} as MediaDevices); (md as any).getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')); if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md, configurable: true }); } catch { /* */ }
  }
  if (dstate === 'sendline') {
    try { localStorage.removeItem('kr8_wf_win'); } catch { /* */ }
    // keeps trying every 2 s (up to 40 s) until the strip is on screen, so a slow start or an open sheet cannot swallow it
    let tries = 0; const iv = window.setInterval(() => { tries++; if (document.getElementById('winShare') || tries > 20) { window.clearInterval(iv); return; } try { localStorage.removeItem('kr8_wf_win'); window.dispatchEvent(new CustomEvent('kr8-win', { detail: { kind: 'ring', n: 3 } })); } catch { /* */ } }, 2000);
  }
  const S = who === 'member' ? session(UIDM, 'google', 'Fah') : who === 'visitor' ? session(UIDV, 'line', 'Lena') : null;
  try {
    if (S) localStorage.setItem('kr8-v5-auth', JSON.stringify(S)); else localStorage.removeItem('kr8-v5-auth');
    if (who === 'visitor') localStorage.setItem('kr8_visitor_intent', String(Date.now()));
    localStorage.setItem('kr8_rv7', '1'); localStorage.setItem('kr8_ask_seen', '1');
    localStorage.setItem('kr8_onb2', JSON.stringify({ line: true, reveal: true, signup: true }));
  } catch { /* */ }
  const M = mocks(who, true, {});
  const st = M._st; const posts = M._soiPosts; const ask = M._ask; const day = M._day;
  const liked: Record<string, boolean> = {}; const backed: Record<string, boolean> = {};
  let soiN = 0;
  const me = who === 'member' ? { name: 'Fah', photo: (import.meta.env.BASE_URL || '/') + 'demo/me.jpg' } : { name: 'Lena', photo: null };
  const W: Record<string, (a: any) => unknown> = {
    kr8_toggle_like: (a) => { liked[a.p_post] = !liked[a.p_post]; const p = posts.find((x) => x.id === a.p_post); if (p) { p.hearted = liked[a.p_post]; p.hearts += p.hearted ? 1 : -1; } return { liked: liked[a.p_post], likes: p ? p.hearts : 1 }; },
    kr8_visitor_like: (a) => { const r = W.kr8_toggle_like(a) as any; return { liked: r.liked, hearts: r.likes, visitor: true, counted: true }; },
    kr8_soi_post: (a) => { soiN++; posts.unshift({ id: 'demo-soi-' + soiN, author_id: who === 'member' ? UIDM : UIDV, name: me.name, photo: me.photo, visitor: false, body: a.p_body, media: a.p_photo || null, created_at: new Date().toISOString(), hearts: 0, hearted: false, comments: 0, me: true });
      const paid = st.flipped && !st.paid ? 3 : 0; st.paid = true; st.posted = true; return { id: 'demo-soi-' + soiN, status: 'approved', day, luck_paid: paid, first_today: soiN === 1 }; },
    kr8_soi_ask: (a) => { ask.unshift({ id: 'a1000000-0000-4000-8000-00000000d' + String(100 + soiN++).slice(-3), author_id: who === 'member' ? UIDM : UIDV, author_name: me.name, author_photo: me.photo, visitor: who !== 'member', body: a.p_body, area: 'Bangkok', created_at: new Date().toISOString(), answers: 0, hearts: 0, hearted: false, top: null, me: true });
      return { id: ask[0].id, status: 'approved', left_today: 2 }; },
    kr8_ask_thread: (a) => ({ q: { id: a.p_post, author_id: UIDV, area: 'Bangkok', body: 'A friend visits for one day. Where would you take them?', details: null, media_path: null, media_kind: null, score: 4, my_vote: 0, answers: 0, top: null, created_at: new Date(Date.now() - 36e5).toISOString() }, answers: [], people: { [UIDV]: { name: 'Mali', photo: null, local: true } } }),
    kr8_ask_vote: (a) => { backed[a.p_id] = a.p_value === 1; return backed[a.p_id] ? 6 : 5; },
    kr8_send_hello: () => '7a7a7a7a-0000-4000-8000-' + String(Date.now()).slice(-12),
    kr8_saved_cashout: () => ({ prize_id: 'demo-prize', amount_thb: 90, balance_thb: 0 }),
  };
  // round 3: today's This or That + daily tasks (the Reels daily orb, Ask BKK card), vote → result → twins
  const vote = { kind: 'pair', q_en: 'Christmas night in Bangkok: walk around the mall lights, or party with new friends?', q_th: 'คืนคริสต์มาสในกรุงเทพฯ: เดินดูไฟประดับที่ห้าง หรือ ปาร์ตี้กับเพื่อนใหม่?', a_en: 'Mall lights', a_th: 'ดูไฟที่ห้าง', a_img: 'tp-25a.jpg',
    b_en: 'Party with new friends', b_th: 'ปาร์ตี้เพื่อนใหม่', b_img: 'tp-25b.jpg', c_en: null, c_th: null, img: null, pick: null as null | string, pct: null as null | Record<string, number> };
  // 8 Dec waves (QA shots): ?tasks=fresh|mid|all in localStorage 'rvdemo_tasks' shows 0, 3 or 6 of 6 tasks collected
  const claimedIds = new Set<string>();
  const tasks = () => {
    let mode = 'fresh'; try { mode = localStorage.getItem('rvdemo_tasks') || 'fresh'; } catch { /* */ }
    const n = mode === 'all' ? 6 : mode === 'mid' ? 3 : 0;
    const mk = (id: string, rings: number, i: number, extra: Record<string, unknown> = {}) => ({ id, rings, done: i < n || mode === 'ready' || (id === 'vote' && !!vote.pick), claimed: i < n || claimedIds.has(id), ...extra });
    return { on: true, day, resets_at: new Date(Date.now() + 6 * 3600e3).toISOString(), verified: true, max: 12, rings_today: mode === 'all' ? 12 : mode === 'mid' ? 3 : 0, streak: [true, true, false, false, false, false, false],
      tasks: [mk('open', 1, 0), mk('vote', 1, 1, { vote }), mk('watch', 1, 2, { progress: n > 2 ? 3 : 1, goal: 3 }), mk('ask', 3, 3, { question: { id: 'a1000000-0000-4000-8000-000000000002', body: 'A friend visits for one day. Where would you take them?' }, min_chars: 15 }), mk('photo', 2, 4), mk('post', 5, 5)] };
  };
  M.kr8_tasks_today = tasks;
  W.kr8_task_claim = (a) => { claimedIds.add(String(a.p_task)); return tasks(); };
  if (dstate === 'unread') {
    const row = (id: string, name: string, body: string, unread: number, status: string, byMe: boolean) => ({ thread_id: id, status, opened_by_me: byMe, other_id: 'b0000000-0000-4000-8000-0000000000' + id.slice(-2), other_name: name, other_photo: null, other_langs: ['EN'], other_verified: true, other_area: 'Ari', last_body: body, last_sender_me: false, last_at: new Date(Date.now() - 600e3).toISOString(), unread });
    M.kr8_inbox = () => [row('c0000000-0000-4000-8000-000000000011', 'Mint', 'See you at the cafe at 4?', 3, 'active', true), row('c0000000-0000-4000-8000-000000000012', 'Ploy', 'Thank you!', 1, 'active', true), row('c0000000-0000-4000-8000-000000000013', 'Ken', 'Hi, nice to meet you', 1, 'pending', false)];
  }
  W.kr8_task_vote = (a) => { vote.pick = a.p_pick; vote.pct = { a: 62, b: 38, n: 41 }; return tasks(); };
  M.kr8_task_vote_who = () => [{ first_name: 'Nut', photo: (import.meta.env.BASE_URL || '/') + 'demo/nut.jpg', pick: 'a', n: 25 }, { first_name: 'Jasmines', photo: (import.meta.env.BASE_URL || '/') + 'demo/jas.jpg', pick: 'a', n: 25 }];
  // 25 Dec (mystery): sample twins with tiny demo pictures (stock models, not members) and one secret chat that really answers back
  const TH: string[] = ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAIAAACtAwlQAAACW0lEQVQoFQFQAq/9AVk1HhMUEunj5xsQ/fX5Aej1Avn+AfD5AxAJ//f6/g0F+xcK/QHZzrMTHzHMsZGZjqL2/AAGBf7o9wQC/wDv+AEHAv4SCP4rF/sB3s6o/wwm0sOwhoSc8Pf//gIB7vcAGRIH9Pj7Av7+Hw/9HQ39AaJvL/oOKeHY08bP7PX7AgsIA+/4APQBBwAB/PT1+z0h+ebwBgHdtIGkmZjr7/8lGhImEgPZ6fwACA3W6fjO5PAPCfgEAwH6+gMB9ODEo3pa0d36cWdGurbK+fj9/woP9wUNwdbmFwzu2OgEQiwFAeq7hL6ql9PdAnNsS6OlxQgC/vL9BQkIB8bsBPTu3voBAzghAAG6gTzGwtoVBwdaYkm3rMTq8vgHDxMOBP7R9w7y8+kLCfUxKyUBZTwWEgMC+QAJVkQjwcPcBgEE9v4GEREF2u78FyMi4dnLIRkSAUApGS4SAM3k/icgEWs/E9jc8vH+C+r6/Q8WFyIgFsG5szQ2NAFDKxocCP7Z6v8EBQOXYiTc3+/e8ALb6vY7PDwWCfH958wlQ1YBRisYHA4FDxgaHhgQJvnfDAoH0OwF5+/3EA0HLTgyJx79IFCTAcOlewj/+f317/Pp8Nq4vSUgFvIHCtDq++np8VRqYQ4HAzFJWAHgwpbc09Py6OLr0tf05u4MCwkIFAnV7gITIykxPzoB/f0E/fgB7NSpuZuO9evo29b0Avz9AAIDKysevtPmJzk5Lj06AP/+9fDuAezSp6aOjOLj6+Do+xgNCBQWEgYD/+Pm7hojIzAsHwMPFu/6/lv9H6HsUGSHAAAAAElFTkSuQmCC", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAIAAACtAwlQAAACW0lEQVQoFQFQAq/9AdW2x/sIH/r38QUUGcrZ8OAPCDAZ+Sv60r/49xoPFADh7OUL/wHLztS13unu5bZACxkQAOYF/xMeHxylwe8jNDD5HQDW696gz8IByNr2AAD8AfTY0N7dFeoBFBQV5vb5yevEBBQUTyFL0vPwGf/iAc3W3PcCFw8KBPb4/vn7/e7z+dbt4vvrxC4H7Jzi/v79DSEG8AHMy70MEBnn9A3Yxb3WztENCgk2UVsADRr3+PkNCgTJ39RJspwBg3huKC4s1NDcNCw3ICAh49nMusrOUGh6DxMR3OPv+Pv/MvDUAZGPlQn89zoyP8/EuhgfICIhGsO2qPgXKExaXAH/+/b17/zh3AE1KiRIPUU2JyYcJCny49jY29n//PGsztuJkIYGCxMHAvoB/O8BRzUjTkda9u71GwX3JTM4BPXqbo6R1+fuWVFEHyQhLDUn8P/UARENDYhzdhwAAdXb0h4LBubo43m2xQoFAnNmXRkwPjc0H/Hz3AEPCgxfQzYnEhDv5+W+2eDT6/Hw+fsIAwFhPiwnTmBMT0/x8OgBGxAQYDgnAvDuotHi4/n7BAEBBwQE/v7+aDYpRFVmJEM/6t3aASkXFmQ5JwTj6+jw9u8AAsnu7h8REUIgI/fq5ik6PQc5M/HczwExHhx4VU0c1dvy9vnD7u4E//1FJij+/vvS2tr4BAD7HhYNIhEBNiIhbzo5H+zs2e7vwejmNxIRDQQDHBob6+Dd5PHx+f3/A1MsATUkJoEjIAT5+bjf2+z5+D8bHQ4GBgIHBB0TFejp6wsFBL8zDlo+ILNSThitAAAAAElFTkSuQmCC", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAIAAACtAwlQAAACW0lEQVQoFQFQAq/9AZ3F/wD/AAAAAAP/AAD+AAD/AAP+AAL+AAH/AAAAAAH9/wMAAQGdxf///gD/9/rsytLX6dPYysIMGSw3NzssMzgDAwAB/gD+/QABncX++dniw5eMxt3EOxAiLi9J9Ckjqq2LQVFtQURJAgEA/vwAAaKK0LmjmvskTBTguxD08Q0nMvwzLvUQBJOZp5CHhA8ODv/9AAFnLmfS8e8+Nm9I7dDE7Nwma2Sxur01XlN4bnRnUFM9TlMA/wABdnCk9PUCQuMG4s2iAgkU7U9LFhohByUP6fbu9tXwNEhEAP4AAZ3D/r+qqOyljYcgTscjKessChILEO0CFgkGB/Hq2jdGRP35AAGLrfWSaDj98Oa5KWvZVEYHSDLUxcWzsNUB8Oc+PzczVEsD/AYBWWSft6NyA/7/sRdVtA33yvzpy+XQ+vv5EAsXWztoGwkOHUxBARsTMvn35f/9/HwSO7L949n05u369gABARUUJoicyQjm5APGzgETCxwGBQ0SBwojEiPu6dbT9eT+/v/9AQAgJUxXZo0hIRMLCQMBFQ0dDTeAPh8ZCAMGA/TntLN78Pv2/wD/LChzEBc2KAoLGwL8ASo2WzRvnSMWAfGy6BM6CpRsPgD8/fr89Cg6g0dFUd7U7Qjy2gE4c9BfXi7l3/vNse382K3Z4bb69dv8/fhii6o8QDeyo+4K6NkBFWToERILGgAAH/b2+dPDydmT/f71FiY9e5eF8e0H5NvxEwMBAYtl4uQCBAD3+P729+Xo0M/ktR48UDc+MEc9JObbAAIAAAQCAOieErT4JFO8AAAAAElFTkSuQmCC", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAIAAACtAwlQAAACW0lEQVQoFQFQAq/9AQwYIwAGCQAGCQIGCAEFBgAFBQcHByMZGhUXGg0bG+Lw8REVEgEQHStMZGj+/f3q7O3p7e7t7/H9+PYNCwoLDhINGRs3NzBPOS4BJjFCn7GpNx0U/QAA9Pn7AgEBaYqby8XFCRIXhDIgS1BKBCMjATpHW5afkScTDYyLjcjAwSEkIAEeI7fC0QgOE6s1FyY7O/gcJgE+SFl5josN6OCvhHMjEQvxAAPjBQvoDB99Ae4gIBQPJSnz/xABGic1Kj07A9vWRxD8KBoTDBQTytzk5RYhUe3pNi8eBg8K9PQKARYpPCcODxkK/kUR/CMhHAIEAs/j6eYQFW0KARwTAwAGAPP9JQEfN07v7uRDEAFmKTzu/vQcHgCxztrsBQyUWkgM59MA//j1AjcBdFJdTISEvGZdfkR16wPxu9ulz+ny7QIMHx8ZAAQJGvjvSg8NAVw0PBY2MufGu3M0NO8E/Nzt59fx/vH/A9ry+x4hHTYKAAnz+AFmR1LP7eAW/vIUEgoEAP0aBA0JCAv6/wDv9AAEDgsJAwAqHBUBlkFMrPfs/f34OR8TAv39JAgBBwMDuOz75PcDKRkPUQ0HCAkGAYUpK+ciJQMC6zwfFvL/BdXm58Lo99zz/Q0CBCgNBVscEyAQCgGzPDywERICB+lBKSjJ7fikytf++f37+gD//AIiCAQF//5aIhIBlDEyrhEM5wHeLx8oGBIgob3I+/b5+/oAAPsACQEBGQUFIw8DAYssMKcPB+z87BoKCCkVGa/W4fv5/P77AhoCARYGBP0BAuDz+xie38ifOE90AAAAAElFTkSuQmCC", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAIAAACtAwlQAAAB4UlEQVQoFYXBT2iSYRgA8Of51LlSN7eZI00XLEmptQyECbpDERsL+nPYwGDQxeqwdqvLKIIgOlQQrA5hwQ7rUMeCWDSijlGNDHG5dOXcqg2/4d8v3+99nzcQgm7+fshIQivISEIryEhCK8hIQpOUkmtl0lmbtQsNRvgPMpIAIKUUWnn7y4LgpHOy+0I2lw/+QUayUa9kP73KptJr2cxGWTsaChw4EnYeHkVEaMKGIKE3Pi8kVlJrZsG3isVkbnPP/n0nTo0dDI8gIgBgqVJq32mTkhafzHuUcqP6c2m5kHi3Oj4WnLp222A0AQAuvnkbGY4CQG7pQ/rFM7cTCxvqvZfpuce33AMRaMKR0xOzd+94+9wA8Oj6DP3+FvS7P9Z6hkIDg8dPIiIA4M2puG7unr48bbZ3nz8z8SNfSNy/0XUoSkRtRiipm6Km4tzFWLsv0O/pdQZCk7F4eDhy6eqMRPijacrWssthUEDi8yvnPJFofX3Feyz28MH82Qtxa2eHIMG5bqFfu0xVAMTk01nH0KhWKhotnWabg4TknAviREKp57x2EwJi8v1ri333DmSZfN7V57N1OOuVqk6MiJG66vftlYSY+54hLkFC5mvKPxgEqeissa3mELHH2muoqtXa+l9OtOf11gofhwAAAABJRU5ErkJggg=="];
  M.kr8_vote_twins = () => (vote.pick ? { ok: true, voted: true, can_chat: true, day, pick: vote.pick, choice_en: vote.pick === 'a' ? vote.a_en : vote.b_en, choice_th: vote.pick === 'a' ? vote.a_th : vote.b_th, total: 3,
    twins: [{ k: 'tw1', gender: 'female', area: 'Ari', who: 'local', interests: ['coffee', 'film_photos'], online: true, chat: false, thumb: TH[0] }, { k: 'tw2', gender: 'female', area: 'Silom', who: 'local', interests: ['music'], online: false, chat: false, thumb: TH[1] }, { k: 'tw3', gender: 'female', area: 'Thonglor', who: 'traveller', interests: ['street_food'], online: true, chat: false, thumb: TH[2] }] } : { ok: true, voted: false });
  // QA: localStorage rvdemo_few = 0 or 1 real twins (the parrots fill the deck)
  { let few = ''; try { few = localStorage.getItem('rvdemo_few') || ''; } catch { /* */ }
    if (few) { const f0 = M.kr8_vote_twins as () => any; M.kr8_vote_twins = () => { const r = f0(); return r.twins ? { ...r, total: Number(few), twins: r.twins.slice(0, Number(few)) } : r; }; } }
  // the reasons wall on my photo (QA: localStorage rvdemo_wall = 1)
  { let on = false; try { on = localStorage.getItem('rvdemo_wall') === '1'; } catch { /* */ }
    const rs: any[] = [{ id: 'r1', pick: 'a', key: 'l1', th: 'ชอบเดินดูไฟสวยๆ', en: 'I love walking under the lights', own_words: false, ups: 0, mine: false, upvoted: false, name: null, photo: null }, { id: 'r2', pick: 'b', key: 'p1', th: 'อยากเจอคนใหม่ๆ', en: 'I want to meet new people', own_words: false, ups: 0, mine: false, upvoted: false, name: null, photo: null }];
    const R = () => ({ day, voted: !!vote.pick, my_pick: vote.pick, presets: { a: [{ k: 'l1', th: 'ชอบเดินดูไฟสวยๆ', en: 'I love walking under the lights' }, { k: 'l2', th: 'ถ่ายรูปสวย', en: 'Best photos' }], b: [{ k: 'p1', th: 'อยากเจอคนใหม่ๆ', en: 'I want to meet new people' }] }, reasons: rs });
    if (on) { M.kr8_task_reasons_today = R; W.kr8_task_reason = (a) => { rs.unshift({ id: 'me', pick: vote.pick, key: a.p_reason || null, th: a.p_text || 'ถ่ายรูปสวย', en: a.p_text || 'Best photos', own_words: !!a.p_text, ups: 0, mine: true, upvoted: false, name: 'Fah', photo: me.photo }); return R(); }; } }
  { const tid = 'c0000000-0000-4000-8000-000000000021'; const say = ['Haha same! I just like looking up at the lights 😄', 'CentralWorld, always. You?', 'A photo there every year, it is tradition', 'You ask good questions', 'Okay last one, then you see me 👀'];
    const chat: { id: number; mine: boolean; body: string; created_at: string }[] = []; let seen = false; let n0 = 0; try { n0 = Number(localStorage.getItem('rvdemo_twin') || 0); } catch { /* */ }
    const push = (mine: boolean, body: string) => { chat.push({ id: chat.length + 1, mine, body, created_at: new Date().toISOString() }); };
    for (let i = 0; i < n0; i++) { push(true, ['Mall lights too! Which mall?', 'Siam for me', 'Do you take someone?', 'I will bring coffee', 'Deal'][i] || 'Hi'); push(false, say[i]); }
    const cnt = (m: boolean) => chat.filter((c) => c.mine === m).length;
    const tw = () => { const m = cnt(true), t = cnt(false), l = Math.min(m, t), rv = l >= 5; return { thread_id: tid, revealed: rv, reveal_new: rv && !seen, day, opened_by_me: true, started: new Date(Date.now() - 6e5).toISOString(), choice_en: vote.a_en, choice_th: vote.a_th, gender: 'female', who: 'local', area: 'Ari', thumb: rv ? null : TH[0],
      mine: m, theirs: t, clues: [{ k: 'area', v: l >= 1 ? 'Ari' : null }, { k: 'into', v: l >= 2 ? ['coffee', 'film_photos'] : null }, { k: 'pick', v: l >= 3 ? { en: 'Rooftop bar', th: 'รูฟท็อปบาร์' } : null }, { k: 'letter', v: l >= 4 ? 'M' : null }], name: rv ? 'Mint' : null, other_id: rv ? 'b0000000-0000-4000-8000-000000000021' : null, photo: rv && !seen ? (import.meta.env.BASE_URL || '/') + 'demo/wf0.jpg' : null, my_photo: rv ? me.photo : null }; };
    const inbox0 = M.kr8_inbox;
    M.kr8_inbox = (...a: unknown[]) => [...(chat.length ? [{ thread_id: tid, status: 'active', opened_by_me: true, other_id: 'b0000000-0000-4000-8000-000000000021', other_name: 'Mint', other_photo: (import.meta.env.BASE_URL || '/') + 'demo/wf0.jpg', other_langs: ['TH', 'EN'], other_verified: true, other_area: 'Ari', last_body: chat[chat.length - 1].body, last_sender_me: chat[chat.length - 1].mine, last_at: chat[chat.length - 1].created_at, unread: 0 }] : []), ...((typeof inbox0 === 'function' ? (inbox0 as any)(...a) : inbox0) || [])];
    M.kr8_twin_threads = () => (chat.length ? [tw()] : []);
    const msgs0 = M.kr8_thread_messages;
    M.kr8_thread_messages = (a: any) => (a?.p_thread === tid ? chat : (typeof msgs0 === 'function' ? (msgs0 as any)(a) : msgs0) || []);
    const reply = () => { window.setTimeout(() => { const t = cnt(false); if (t < 5 && t < cnt(true)) push(false, say[t]); window.dispatchEvent(new Event('kr8-demo-inbox')); }, 1500); };
    W.kr8_twin_hello = (a) => { if (!a.p_body) return { thread: chat.length ? tid : null }; push(true, a.p_body); reply(); return { thread: tid }; };
    W.kr8_send_message = (a) => { if (a.p_thread === tid) { push(true, a.p_body); reply(); } return chat.length; };
    W.kr8_twin_seen = () => { seen = true; return null; }; }
  // 8 Dec (first-visit tour QA): an invite code that resolves (k00114 = Fah), a This or That reveal with faces, three faces for the cold landing
  { const B = (import.meta.env.BASE_URL || '/') + 'demo/';
    const tw = (n: string, f: string, i: number) => ({ face: true, i: n[0], area: 'Ari', blur: '', name: n, photo: B + f, k: 'demo' + i });
    M.kr8_ref_card = (a: any) => (String(a.p_code || '').toLowerCase() === 'k00114' ? { name: 'Fah', photo: B + 'lena.jpg', friends: [], friends_n: 0 } : null);
    M.kr8_ref_latest_post = () => null;
    M.kr8_meet_faces = [['wf0', 1], ['wf2', 1], ['wf3', 0], ['wf4', 0], ['wf5', 1], ['lena', 0]].map(([f, o]) => ({ photo: B + f + '.jpg', online: !!o }));
    M.kr8_tot_reveal = () => ({ ...M.kr8_tot_public, reveal: true, a_tw: [tw('Mint', 'f1.jpg', 1), tw('Ploy', 'f2.jpg', 2), tw('Nok', 'f3.jpg', 3)], b_tw: [tw('Aom', 'f3.jpg', 4), tw('Ton', 'f2.jpg', 5)] }); }
  // soi feed/questions reflect the local writes
  M.kr8_soi_feed = () => ({ items: posts.map((x) => ({ id: x.id, kind: 'soi', author: { id: x.author_id, name: x.name, photo: x.photo, visitor: !!x.visitor, me: !!x.me }, body: x.body, photo: x.media, created_at: x.created_at, day, colour: 'yellow', hearts: x.hearts, liked: !!x.hearted, replies: x.comments, top: !!x.top_today })), next: null });
  M.kr8_soi_questions = () => ({ items: ask.map((q) => ({ id: q.id, author: { id: q.author_id, name: q.author_name, photo: q.author_photo, visitor: q.visitor, me: !!q.me }, body: q.body, details: null, created_at: q.created_at, status: 'approved', answers: q.answers, backs: q.hearts, backed: q.hearted,
    top_answer: q.top ? { id: q.id + 'a', author: { id: 'x', name: q.top.name, photo: q.top.photo, visitor: false, me: false }, body: q.top.body, backs: 5 + (backed[q.id + 'a'] ? 1 : 0), backed: !!backed[q.id + 'a'], can_back: who === 'member' } : null })), next: null });
  // 24 Dec Thread (m474): one feed for everyone, signed out too; sample people and sample parrot lines
  { const P2 = (f: string) => (import.meta.env.BASE_URL || '/') + 'demo/' + f; const TH2 = demoLang() === 'th'; const q = (en: string, th: string) => (TH2 ? th : en);
    const at = (m: number) => new Date(Date.now() - m * 6e4).toISOString(); const id = (n: number) => 'a2000000-0000-4000-8000-0000000000' + String(n).padStart(2, '0');
    const au = (n: string, f: string | null, visitor = false) => ({ id: 'u-' + n, name: n, photo: f ? P2(f) : null, visitor, me: false });
    const pr = (side: string, en: string, th: string) => ({ side, en, th });
    const items: any[] = [
      { id: id(1), kind: 'soi', author: au('Ploy', 'th_ploy.jpg'), body: q("Card 9, “The Group Photo”. In tonight's group photo someone moves to stand next to you. Twice.", "ไพ่ใบที่ 9 “รูปหมู่” ถ่ายรูปหมู่คืนนี้ มีคนขยับมายืนข้างเธอ สองรอบ"), created_at: at(9), hearts: 6, replies: 1 },
      { id: id(2), kind: 'soi', author: au('Tong', 'th_tong.jpg'), body: q("Card 16, “The Office Cardigan”. The air-con remote goes missing and the office splits into two tribes by 2 pm.", "ไพ่ใบที่ 16 “เสื้อคลุมออฟฟิศ” รีโมตแอร์หาย บ่ายสองออฟฟิศแตกเป็นสองก๊ก"), created_at: at(14), hearts: 4, replies: 0 },
      { id: id(3), kind: 'soi', author: au('Gift', 'th_gift.jpg'), body: q("Card 21, “The Kreng Jai”. The table is too polite to say who owes what, so the quietest person pays.", "ไพ่ใบที่ 21 “เกรงใจ” ทั้งโต๊ะเกรงใจไม่กล้าพูดว่าใครค้างเท่าไหร่ คนเงียบสุดเลยจ่าย"), created_at: at(21), hearts: 9, replies: 2 },
      { id: id(4), kind: 'soi', tag: 'spotted', author: au('Fern', 'th_fern.jpg'), body: q('The lights are up on this lane tonight.', 'คืนนี้ซอยนี้เปิดไฟแล้ว สวยมาก'), has_photo: true, created_at: at(18), hearts: 12, replies: 3,
        parrots: [pr('mango', 'Four people, four drinks, zero photos of each other. Growth.', 'สี่คน สี่แก้ว ไม่มีใครถ่ายรูปให้ใครเลย พัฒนาแล้วนะ')] },
      { id: id(5), kind: 'ask', author: au('Lena', null, true), body: q('Is the BTS still running after midnight on Fridays?', 'คืนวันศุกร์ BTS ยังวิ่งหลังเที่ยงคืนไหม?'), created_at: at(24), hearts: 12, replies: 2,
        parrots: [pr('kaew', 'Late trains thin out! Check the last-train board at your station before you go in.', 'ดึกๆ รถน้อยลงนะ ดูป้ายรถเที่ยวสุดท้ายที่สถานีก่อนเข้าไป'), pr('mango', 'The train sleeps earlier than you do. Plan like it.', 'รถไฟเข้านอนก่อนเธออีก เผื่อเวลาไว้ด้วย')],
        preview: [{ id: id(51), kind: 'a', name: 'Tong', photo: P2('th_tong.jpg'), body: q('Take the MRT side, it’s quieter. Keep a taxi app open as plan B.', 'ไปฝั่ง MRT คนน้อยกว่า แล้วเปิดแอปแท็กซี่เผื่อไว้ด้วย') }] },
      { id: id(6), kind: 'soi', tag: 'plan', author: au('Mint', 'th_mint.jpg'), body: q('Walking Lumphini at 6 pm, then noodles. Two more people?', 'หกโมงเย็นไปเดินสวนลุม แล้วต่อก๋วยเตี๋ยว ขาดอีกสองคน'), created_at: at(34), hearts: 5, replies: 4,
        parrots: [pr('kaew', 'I’m in! I’ll scare the monitor lizards politely.', 'ไปด้วย! เดี๋ยวไล่ตัวเงินตัวทองให้อย่างสุภาพ')] },
      { id: id(7), kind: 'soi', author: au('Boss', null), body: q('My Grab driver and I had the same phone case. We did not speak. We both knew.', 'พี่แกร็บใช้เคสมือถือลายเดียวกับเรา ไม่มีใครพูดอะไร แต่รู้กัน'), created_at: at(52), hearts: 21, replies: 6,
        parrots: [pr('mango', 'Congratulations on the longest relationship of your week.', 'ยินดีด้วยกับความสัมพันธ์ที่ยาวที่สุดในรอบอาทิตย์')] },
    ];
    const pin: any = { id: id(90), kind: 'ask', official: true, author: { id: 'fd5cca36-9be2-4dde-9d7d-2dd9c898deaa', name: 'Kring Team', photo: null, visitor: false, me: false }, body: q('Rain at 6 pm. You have no umbrella and a 7 pm plan. What do you do?', 'หกโมงฝนตก ไม่มีร่ม แต่มีนัดทุ่มนึง ทำไงดี?'), created_at: at(300), hearts: 8, replies: 14,
      parrots: [pr('kaew', 'Skywalk to the BTS! Mostly dry!', 'เดินสกายวอล์กไป BTS เลย เปียกนิดเดียว!'), pr('mango', 'Text “five minutes away”. You have not left.', 'พิมพ์ไปว่า “อีกห้านาทีถึง” ทั้งที่ยังไม่ออกจากบ้าน')],
      preview: [{ id: id(91), kind: 'a', name: 'Mint', photo: P2('th_mint.jpg'), body: q('Grab a 7-Eleven poncho and own it.', 'ซื้อเสื้อกันฝนเซเว่นแล้วเดินแบบมั่นๆ') }] };
    const ans: Record<string, any[]> = { [id(5)]: [{ id: id(51), a: 'Tong', p: 'th_tong.jpg', m: 3, s: 7, body: q('Take the MRT side, it’s quieter. Keep a taxi app open as plan B.', 'ไปฝั่ง MRT คนน้อยกว่า แล้วเปิดแอปแท็กซี่เผื่อไว้ด้วย') }, { id: id(52), a: 'Fern', p: 'th_fern.jpg', m: 2, s: 4, body: q('Staff at the gate will tell you the last train if you ask.', 'ถามพี่ที่ประตูสถานีได้เลย เขาบอกเที่ยวสุดท้ายให้') }],
      [id(90)]: [{ id: id(91), a: 'Mint', p: 'th_mint.jpg', m: 200, s: 11, body: q('Grab a 7-Eleven poncho and own it.', 'ซื้อเสื้อกันฝนเซเว่นแล้วเดินแบบมั่นๆ') }, { id: id(92), a: 'Boss', p: null, m: 180, s: 6, body: q('Message everyone “rain check”. They were hoping you would.', 'ทักไปเลื่อนเลย ทุกคนรอให้มีคนเลื่อนก่อนอยู่แล้ว') }] };
    const all = () => [pin, ...items];
    M.kr8_thread_feed = () => ({ on: true, pin, items: items.map((x) => ({ status: 'approved', ...x, ...(x.born && Date.now() - x.born < 4000 ? { wait: 'typing' } : {}) })), next: null });
    M.kr8_thread_photo = () => P2('th_market.jpg');
    const myP = { id: who === 'member' ? UIDM : UIDV, name: me.name, photo: me.photo, visitor: who !== 'member', me: true };
    W.kr8_soi_post = (a) => { soiN++; const nid = 'a2000000-0000-4000-8000-0000000001' + String(soiN).padStart(2, '0'); items.unshift({ id: nid, kind: 'soi', author: myP, body: a.p_body, photo: a.p_photo || null, created_at: new Date().toISOString(), born: Date.now(), hearts: 0, replies: 0 }); const paid = st.flipped && !st.paid ? 3 : 0; st.paid = true; st.posted = true; return { id: nid, status: 'approved', day, luck_paid: paid, first_today: soiN === 1 }; };
    W.kr8_thread_tag = (a) => { const x = items.find((y) => y.id === a.p_post); if (x) x.tag = a.p_tag; return true; };
    W.kr8_soi_ask = (a) => { soiN++; const nid = 'a2000000-0000-4000-8000-0000000002' + String(soiN).padStart(2, '0'); items.unshift({ id: nid, kind: 'ask', author: myP, body: a.p_body, created_at: new Date().toISOString(), hearts: 1, liked: true, replies: 0, born: Date.now() }); return { id: nid, status: 'approved', left_today: 2 }; };
    W.kr8_toggle_like = (a) => { const x = all().find((y) => y.id === a.p_post); if (x) { x.liked = !x.liked; x.hearts += x.liked ? 1 : -1; } return { liked: !!x?.liked, likes: x?.hearts || 0 }; };
    W.kr8_ask_vote = (a) => { const x = all().find((y) => y.id === a.p_id); if (x) { x.liked = a.p_value === 1; x.hearts += x.liked ? 1 : -1; return x.hearts; } for (const l of Object.values(ans)) { const y = l.find((z) => z.id === a.p_id); if (y) { const on = a.p_value === 1; if (!!y.v !== on) { y.v = on; y.s += on ? 1 : -1; } return y.s; } } return 0; };
    W.kr8_ask_answer = (a) => { soiN++; const nid = 'a2000000-0000-4000-8000-0000000003' + String(soiN).padStart(2, '0'); (ans[a.p_post] ||= []).push({ id: nid, a: me.name, p: null, own: true, m: 0, s: 1, body: a.p_body }); return nid; };
    W.kr8_ask_thread = (a) => { const x = all().find((y) => y.id === a.p_post) || pin; const l = ans[x.id] || []; const people: any = {}; const rows = l.map((y) => { const uid2 = y.own ? myP.id : 'u-' + y.a; people[uid2] = { name: y.a, photo: y.own ? me.photo : y.p ? P2(y.p) : null, local: true }; return { id: y.id, parent_id: null, author_id: uid2, body: y.body, media_path: null, media_kind: null, score: y.s, my_vote: y.v ? 1 : 0, created_at: at(y.m) }; });
      return { q: { id: x.id, author_id: x.author.id, area: 'Bangkok', body: x.body, details: null, media_path: null, media_kind: null, score: x.hearts, my_vote: 0, answers: l.length, top: null, created_at: x.created_at }, answers: rows, people }; };
  }
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
    if (url.origin === location.origin) return realFetch(input, init);
    if (!/supabase\.co$/.test(url.hostname)) return new Response('', { status: 200 });   // weather, Sentry, analytics: quiet
    const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    if (method === 'OPTIONS') return new Response('', { status: 200 });
    let args: any = {}; try { args = JSON.parse(typeof init?.body === 'string' ? init.body : '{}'); } catch { /* */ }
    const p = url.pathname;
    try { const w = window as any; (w.__rvLog ||= []).push({ fn: p.split('/').pop(), a: args }); } catch { /* demo log for QA shots */ }
    if (p.startsWith('/auth/v1/')) {
      const k = p.slice(9);
      if (k === 'token' || k === 'user') return S ? json(k === 'token' ? S : S.user) : json({ error: 'invalid_grant' }, 400);
      if (k === 'settings') return json({ external: { google: true, email: true } });
      return json({});
    }
    if (p.startsWith('/storage/v1/object/sign')) return json((args.paths || []).map((x: string) => ({ path: x, signedURL: null, error: 'demo' })));
    if (p === '/functions/v1/kr8-ask-translate') {   // round 22: stored Soi / Ask translations
      const TR = ((M as any)._tr || {}) as Record<string, { en?: string; th?: string }>; const tg = args.target === 'th' ? 'th' : 'en';
      return json({ status: 'ok', items: (args.items || []).map((it: { kind: string; id: string }) => { const x = TR[`${it.kind}:${it.id}`]?.[tg]; return x ? { ...it, status: 'ok', text: x } : { ...it, status: 'same' }; }) });
    }
    if (p.startsWith('/storage/') || p.startsWith('/functions/')) return json(null);
    const fn = p.includes('/rpc/') ? p.split('/rpc/')[1] : null;
    if (!fn) return json([]);
    if (W[fn]) return json(W[fn](args));
    if (Object.prototype.hasOwnProperty.call(M, fn)) { const v = M[fn]; return json(typeof v === 'function' ? v(args, M) : v); }
    return json(null);
  };
  // the view switch: one 28px dot top-left; a tap opens the three choices, a choice reloads (and the dot is all that shows again)
  const mount = () => {
    if (document.getElementById('rvDemoSw')) return;
    const dt = rv7Tx(demoLang());   // round 6: the switch reads in all six app languages
    const names: [Who, string][] = [['member', dt('dmMember')], ['visitor', dt('dmVisitor')], ['out', dt('dmOut')]];
    const d = document.createElement('div'); d.id = 'rvDemoSw';
    d.setAttribute('style', 'position:fixed;bottom:calc(env(safe-area-inset-bottom,0px) + 82px);left:8px;z-index:8000;display:flex;align-items:center;gap:2px;font:600 12px Inter,system-ui,sans-serif');
    const dot = document.createElement('button'); dot.type = 'button'; dot.setAttribute('aria-label', 'Demo view');
    dot.setAttribute('style', 'all:unset;cursor:pointer;opacity:.6;width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#6d6cff,#e25aa8);box-shadow:0 3px 10px rgba(0,0,0,.5);display:grid;place-items:center;color:#fff;font:800 12px Inter,sans-serif');
    dot.textContent = who === 'member' ? 'M' : who === 'visitor' ? 'V' : '–';
    const menu = document.createElement('div');
    menu.setAttribute('style', 'display:none;gap:2px;padding:3px;margin-left:6px;border-radius:999px;background:rgba(12,13,22,.92);box-shadow:0 4px 14px rgba(0,0,0,.5)');
    for (const [k, l] of names) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = l;
      b.setAttribute('style', `all:unset;cursor:pointer;padding:7px 11px;border-radius:999px;color:#fff;${k === who ? 'background:linear-gradient(135deg,#6d6cff,#e25aa8)' : 'opacity:.75'}`);
      b.onclick = () => { menu.style.display = 'none'; if (k === who) return; try { localStorage.setItem(KEY, k); sessionStorage.clear(); } catch { /* */ } location.reload(); };
      menu.appendChild(b);
    }
    dot.onclick = () => { menu.style.display = menu.style.display === 'none' ? 'flex' : 'none'; };
    d.appendChild(dot); d.appendChild(menu);
    // round 12: the demo dot never covers rows: hidden while a sheet or the board is open
    const st = document.createElement('style'); st.textContent = 'body:has(#tasksSheet, #kxRanking, [role="dialog"]) #rvDemoSw { display: none !important; }';
    document.head.appendChild(st);
    document.body.appendChild(d);
  };
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
}

// runs as soon as this module is evaluated (main.tsx imports it first), before the app's own modules read the switch cache
if (import.meta.env.VITE_RV_DEMO === '1') rvDemoInstall();
