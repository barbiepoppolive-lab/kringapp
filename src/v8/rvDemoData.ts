// @ts-nocheck
/* Revamp demo (VITE_RV_DEMO=1 builds only): the QA mock data from revamp_7dec/qa/lib.cjs, matching API.md v4. Never in a normal build. */
const BASE = (import.meta.env.BASE_URL || '/');
const QA = BASE + 'demo/';
export const UIDM = '0b1e7a11-5a1d-4c0e-9a77-00000000a10e';
export const UIDV = '0b1e7a11-5a1d-4c0e-9a77-00000000b20f';
const P = (n) => QA + n;
const PL = (n) => '../media/places/' + n + '.jpg';   // demo: a different photo per member
const PEOPLE = [['Nut', 'nut.jpg', 'Ari'], ['Jasmines', 'jas.jpg', 'Thonglor'], ['Ploy', 'q1.jpg', 'Siam'], ['Mint', PL('siam-square'), 'Sukhumvit'], ['Nat', PL('silom-road'), 'Silom'], ['Yui', PL('lumphini-park'), 'Ari'], ['Ton', PL('charoen-krung'), 'Bang Rak'], ['Aom', PL('thonglor'), 'Thonglor'], ['Lena', 'p_field.jpg', 'Sukhumvit'], ['Em', 'em.jpg', 'Silom']];
const uid = (i) => `6f1c2b1e-0000-4000-8000-${String(100000000000 + i)}`;
const now = Date.now();
// round 5 (Thai user test: English captions flashed first): the demo picks the language the SAME way the app does (?lang= link, the
// saved choice, then the phone's language), before anything draws, so Thai mode never starts from English sample text
export function demoLang(): string {
  try {
    const asked = new URLSearchParams(location.search).get('lang');
    if (asked) return asked.toLowerCase();
    const saved = localStorage.getItem('kr8_lang'); if (saved) return saved;
    const nav = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    return nav.slice(0, 2).toLowerCase() || 'en';
  } catch { return 'en'; }
}
const TH = demoLang() === 'th';
/** hotfix A demo: ?board=empty shows the start-of-day boards (Daily empty, This week with 1 person) */
const EMPTY = (() => { try { return new URLSearchParams(location.search).get('board') === 'empty'; } catch { return false; } })();
/** 8 Dec board demo: ?gate=0|2|4|7 (or localStorage rvdemo_gate) = my prize ticket: 0 friends/20 Rings, 2 (+1 pending), 4 unlocked, 7 well past. Default 1 friend, 33 Rings. */
const GATE = (() => { let g = ''; try { g = new URLSearchParams(location.search).get('gate') || localStorage.getItem('rvdemo_gate') || ''; } catch { /* */ }
  const S = { '0': { r: 20, a: 0, p: 0 }, '2': { r: 33, a: 2, p: 1 }, '4': { r: 62, a: 4, p: 0 }, '7': { r: 121, a: 7, p: 1 } }[g] || { r: 33, a: 1, p: 2 };
  const nm = ['Mint', 'Ploy', 'Nut', 'Jas', 'Em', 'Bee', 'Kai', 'Yui', 'Aom'], ph = ['em.jpg', 'q1.jpg', 'jas.jpg', 'nut.jpg', 'p_field.jpg', 'q2.jpg', 'yui.jpg'];
  const friends = [...Array(S.a).keys()].map((i) => ({ name: nm[i], photo: ph[i % ph.length], days: 3 + (i % 2), active: true })).concat([...Array(S.p).keys()].map((i) => ({ name: nm[S.a + i], photo: ph[(S.a + i) % ph.length], days: i === 0 ? 2 : 1, active: false })));
  return { ...S, friends }; })();
const tx = (en, th) => (TH ? th : en);   // demo: sample posts in the viewer's language (the real app translates)
const weekEnd = (() => { const d = new Date(now + 7 * 3600e3); const dow = (d.getUTCDay() + 6) % 7; const e = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + (6 - dow), 23, 59, 59) - 7 * 3600e3; return new Date(e).toISOString(); })();
function ranking(meIn) {
  const others = [142, 118, 96, 81, 64, 52, 47, 41, 28, 22, 15]; let mi = others.findIndex((v) => v < GATE.r); if (mi < 0) mi = others.length;
  const rings = meIn ? [...others.slice(0, mi), GATE.r, ...others.slice(mi)] : [142, 118, 96, 81, 64, 52, 47, 41, 33, 28, 22, 15];   // 8 Dec: the member sits where their Rings put them
  const prizes = [1200, 550, 400, 300, 200, 150, 100, 100];
  const rows = (EMPTY ? rings.slice(0, 1) : rings).map((r, i) => { const p = PEOPLE[i % PEOPLE.length]; const me = meIn && i === mi; return { rank: i + 1, all_rank: i + 1, rings: r, prize: prizes[i] || 0, paid: false, needs: r < 50 ? 50 : null, to_line: null, is_new: i === 10, user_id: me ? UIDM : uid(i), first_name: me ? 'Fah' : p[0], photo: me ? P('me.jpg') : P(p[1]), area: p[2], move: i % 3 === 0 ? 1 : null, is_me: me }; });
  return { week_start: '2026-11-30', ends_at: weekEnd, scope: 'all', area: null, total: rows.length, paid_ranks: 8, floor: 50, posters: 12, min_posters: 5, payout_on: true, open_seats: 0, prizes, rows,
    me: meIn ? { rank: mi + 1, all_rank: mi + 1, rings: GATE.r, prize: 0, move: 1 } : null,
    gap: meIn ? { state: 'below', rank: 9, rings: 33, floor: 50, prize_now: 0, target: { rank: 8, need: 8, prize: 100, open: false }, above: { rank: 8, name: 'Aom', need: 8 }, behind: { rank: 10, diff: 5 }, top10_need: null } : null,
    mine: meIn ? { pending: 0, live: 2, no_place: 0 } : null };
}
export function mocks(who, flag, opts) {
  const member = who === 'member';
  const card = { first_name: member ? 'Fah' : 'Lena', photo: P(member ? 'me.jpg' : 'lena.jpg'), langs: ['th', 'en'], bio: 'Sunsets, canals and good coffee', area: 'Ari', who: 'local', here_until: null, verified: true, terms_accepted_at: '2026-11-20T10:00:00Z', terms_version: 'member-2026-11-17', interests: ['coffee', 'music'], open_to: ['friends'] };
  const rules = { revamp_7dec: flag ? 1 : 0, onb_v2_line: 1, onb_v2_reveal: 1, onb_v2_signup: 1, prize_1: 1200, prize_2: 550, prize_3: 400, prize_4: 300, prize_5: 200, prize_6: 150, prize_7: 100, prize_8: 100, floor: 50, gate: 50, ...((() => { try { if (new URLSearchParams(location.search).get('d2') === '1') localStorage.setItem('rvdemo_d2', '1'); return localStorage.getItem('rvdemo_d2') === '1' ? { daily_rules_v2: 1, rv_cashout_min: 300 } : {}; } catch { return {}; } })()), ...(opts.rules || {}) };
  const feed = PEOPLE.slice(0, 6).map((p, i) => ({ id: `7e000000-0000-4000-8000-00000000000${i}`, kind: 'photo', author_id: uid(i), author_name: p[0], author_photo: P(p[1]), caption: tx('Evening in ' + p[2], 'ยามเย็นที่ ' + p[2]), area: p[2], photo: P(['p_canal.jpg', 'p_field.jpg', 'p_sun.jpg', 'q1.jpg', 'q2.jpg', 'jas.jpg'][i]), created_at: new Date(now - (i + 1) * 3600e3).toISOString(), likes: 10 + i, liked: false }));
  const people = PEOPLE.map((p, i) => ({ user_id: uid(i), first_name: p[0], photo: P(p[1]), langs: ['th', 'en'], bio: 'Coffee, canals, sunsets', area: p[2], who: i === 8 ? 'traveller' : 'local', here: i % 3 === 0, verified: true }));
  const ask = [
    { id: 'a1000000-0000-4000-8000-000000000001', author_id: uid(8), author_name: 'Lena', author_photo: P('p_field.jpg'), visitor: true, body: tx('First time in Bangkok. Motorbike taxi or GrabBike from Asok at night, which is safer?', 'มากรุงเทพฯ ครั้งแรก กลางคืนจากอโศก วินมอเตอร์ไซค์หรือ GrabBike ปลอดภัยกว่ากัน?'), area: 'Sukhumvit', created_at: new Date(now - 3600e3).toISOString(), answers: 3, hearts: 9, hearted: false, top: { name: 'Nut', photo: P('nut.jpg'), body: tx('GrabBike. Price is fixed and the trip is tracked. Orange-vest taxis are fine for short hops too.', 'GrabBike ราคาตายตัวและดูเส้นทางได้ วินเสื้อส้มก็โอเคสำหรับระยะสั้น') } },
    { id: 'a1000000-0000-4000-8000-000000000002', author_id: uid(6), author_name: 'Boss', author_photo: null, visitor: false, body: 'เพื่อนมาเที่ยวแค่วันเดียว จะพาไปไหนที่ไม่ใช่ที่เที่ยวของนักท่องเที่ยว?', area: 'Bangkok', created_at: new Date(now - 2 * 3600e3).toISOString(), answers: 14, hearts: 7, hearted: true, top: { name: 'Jasmines', photo: P('jas.jpg'), body: 'ตลาดน้อยตอนเช้า แล้วนั่งเรือไปตลาดนนทบุรี ถูกและได้ฟีลท้องถิ่นมาก' } },
  ];
  const day = new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
  const soiPosts = [
    { id: 's1', author_id: uid(0), name: 'Nut', photo: P('av_nut.jpg'), visitor: false, body: 'Reservoir at 5 PM. Everything turned gold for ten minutes', media: P('nut.jpg'), created_at: new Date(now - 2 * 3600e3).toISOString(), hearts: 24, hearted: false, comments: 6, top_today: true },
    { id: 's2', author_id: uid(1), name: 'Jasmines', photo: P('av_jas.jpg'), visitor: false, body: 'ทองทั้งวัดที่วัดกัลยาณมิตร ช่วงเช้าเงียบมาก ไปก่อนเก้าโมงนะ', media: P('jas.jpg'), created_at: new Date(now - 3 * 3600e3).toISOString(), hearts: 17, hearted: true, comments: 3 },
    { id: 's3', author_id: uid(2), name: 'Ploy', photo: null, visitor: false, body: 'คนขับแกร็บใส่เสื้อเหลืองเข้ากับร่มฉันพอดีเป๊ะ ขำกันไปทั้งซอย', media: null, created_at: new Date(now - 3.5 * 3600e3).toISOString(), hearts: 12, hearted: false, comments: 4 },
    { id: 's4', author_id: uid(9), name: 'Em', photo: null, visitor: false, body: tx('Yellow lights at the show last night', 'ไฟสีเหลืองที่โชว์เมื่อคืน'), media: P('em.jpg'), created_at: new Date(now - 4 * 3600e3).toISOString(), hearts: 6, hearted: false, comments: 1 },
  ];
  const M = {
    kr8_me: member || who === 'visitor' ? { card: member ? card : null, hellos_today: 0, posts: 3, answers_today: 0, blocked: [], visitor: who === 'visitor' } : null,
    kr8_rings_rules: rules,
    kr8_card_extras: { member_no: 1203, ig_handle: null, tiktok_handle: null, lifetime: 410, level: 3, week: 33, week_rank: 9, founding_no: null, has_reel: true, prizes: 1 },
    kr8_my_face_status: { verified: true, new_check: false, pending: false, blocked: false, tries_left: 3 },
    kr8_weekly_ranking_lite: ranking(member), kr8_weekly_ranking: ranking(member),
    kr8_board_photos: [],
    kr8_people: people, kr8_people_extras2: people.map((p, i) => ({ user_id: p.user_id, interests: ['coffee', 'music'], reels: i % 3, badges: [], last_rank: null, gender: null, open_to: ['friends'], is_new: i === 2, active: i % 2 === 0 })),
    kr8_people_find2: people.map((p, i) => ({ ...p, interests: ['coffee', 'music'], reels: i % 3, badges: [], last_rank: null, gender: i % 2 ? 'male' : 'female', open_to: ['friends'], is_new: i === 2, active: i % 2 === 0, total: people.length })),
    // 9 Dec: the signed-out People list = real-looking face cards (women with a face photo, men as before); demo only
    kr8_people_peek: [...[['Jeed', 'wf0.jpg', 'Riverside'], ['ผึ้ง', 'wf2.jpg', 'Ratchada'], ['แป้นน', 'wf3.jpg', 'Thonglor'], ['Grace', 'wf4.jpg', 'Chatuchak'], ['Yaya', 'wf5.jpg', 'Old Town'], ['โบว์', 'wf6.jpg', 'Bangkok']].map((w, k) => ({ user_id: uid(20 + k), first_name: w[0], photo: P(w[1]), area: w[2], langs: ['th', 'en'], who: 'local', verified: true, interests: ['coffee'], gender: 'female', is_new: false })),
      ...people.filter((p) => ['Nut', 'Nat', 'Ton'].includes(p.first_name)).map((p) => ({ user_id: p.user_id, first_name: p.first_name, photo: p.photo, area: p.area, langs: p.langs, who: p.who, verified: true, interests: ['coffee'], gender: 'male', is_new: false }))],
    // round 4: Ask BKK = Kring asks, members answer (the Kring team's daily questions)
    kr8_ask_feed: (() => {
      const K = '6f1c2b1e-0000-4000-8000-0000000000ee';
      const qs = [
        { id: 'a1000000-0000-4000-8000-0000000000k1', body: tx('Where do you take a friend for the best mango sticky rice, and why there?', 'พาเพื่อนไปกินข้าวเหนียวมะม่วงที่ไหนอร่อยสุด แล้วทำไมต้องร้านนี้?'), ans: 12, score: 18,
          top: { by: 0, body: tx('Kor Panich on Tanao Road. Same family since 1932 and the rice is still warm.', 'ก.พานิช ถนนตะนาว ครอบครัวเดียวกันตั้งแต่ปี 2475 ข้าวเหนียวยังอุ่นอยู่เลย') } },
        { id: 'a1000000-0000-4000-8000-0000000000k2', body: tx('Your favourite free view of the city at night? Tell us how to get there.', 'จุดชมวิวเมืองยามค่ำแบบฟรีที่ชอบที่สุด? บอกวิธีไปด้วย'), ans: 9, score: 11,
          top: { by: 1, body: tx('Rama VIII Bridge park after 7 pm. Walk from Phra Athit pier, the bridge lights up gold.', 'สวนใต้สะพานพระราม 8 หลังหนึ่งทุ่ม เดินจากท่าพระอาทิตย์ สะพานเปิดไฟสีทองสวยมาก') } },
      ];
      return { items: qs.map((q, i) => ({ id: q.id, author_id: K, area: 'Bangkok', body: q.body, details: null, media_path: null, media_kind: null, score: q.score, my_vote: 0, answers: q.ans, created_at: new Date(now - (i + 1) * 3 * 3600e3).toISOString(),
          top: { id: q.id.slice(0, -2) + 'a' + i, parent_id: null, author_id: uid(q.top.by), body: q.top.body, media_path: null, media_kind: null, score: 7 - i, my_vote: 0, created_at: new Date(now - 3600e3).toISOString() } })),
        people: { [K]: { name: 'Kring', photo: null, local: true, official: true }, [uid(0)]: { name: 'Nut', photo: P('nut.jpg'), local: true }, [uid(1)]: { name: 'Jasmines', photo: P('jas.jpg'), local: true } } };
    })(),
    kr8_feed_ranked: feed.map((f) => ({ id: f.id, kind: 'photo', area: f.area, body: f.caption, photo: f.photo, event_id: null, here: false, created_at: f.created_at, video_path: null, poster_path: null, reel_status: null,
      author_id: f.author_id, author_name: f.author_name, author_photo: f.author_photo, author_langs: ['th', 'en'], author_who: 'local', mine: false, answers: [], likes: f.likes, liked: false, saved: false, views: 40 + f.likes })),
    get kr8_feed() { return this.kr8_feed_ranked; },
    kr8_tot_public: { day, live: true, reveal: false, n: 31, q_en: 'Christmas night in Bangkok: walk around the mall lights, or party with new friends?', q_th: 'คืนคริสต์มาสในกรุงเทพฯ: เดินดูไฟประดับที่ห้าง หรือ ปาร์ตี้กับเพื่อนใหม่?', a_en: 'Mall lights', a_th: 'ดูไฟที่ห้าง', b_en: 'Party with new friends', b_th: 'ปาร์ตี้เพื่อนใหม่', a_img: 'tp-25a.jpg', b_img: 'tp-25b.jpg', a_blur: ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAIAAACtAwlQAAACW0lEQVQoFQFQAq/9AVk1HhMUEunj5xsQ/fX5Aej1Avn+AfD5AxAJ//f6/g0F+xcK/QHZzrMTHzHMsZGZjqL2/AAGBf7o9wQC/wDv+AEHAv4SCP4rF/sB3s6o/wwm0sOwhoSc8Pf//gIB7vcAGRIH9Pj7Av7+Hw/9HQ39AaJvL/oOKeHY08bP7PX7AgsIA+/4APQBBwAB/PT1+z0h+ebwBgHdtIGkmZjr7/8lGhImEgPZ6fwACA3W6fjO5PAPCfgEAwH6+gMB9ODEo3pa0d36cWdGurbK+fj9/woP9wUNwdbmFwzu2OgEQiwFAeq7hL6ql9PdAnNsS6OlxQgC/vL9BQkIB8bsBPTu3voBAzghAAG6gTzGwtoVBwdaYkm3rMTq8vgHDxMOBP7R9w7y8+kLCfUxKyUBZTwWEgMC+QAJVkQjwcPcBgEE9v4GEREF2u78FyMi4dnLIRkSAUApGS4SAM3k/icgEWs/E9jc8vH+C+r6/Q8WFyIgFsG5szQ2NAFDKxocCP7Z6v8EBQOXYiTc3+/e8ALb6vY7PDwWCfH958wlQ1YBRisYHA4FDxgaHhgQJvnfDAoH0OwF5+/3EA0HLTgyJx79IFCTAcOlewj/+f317/Pp8Nq4vSUgFvIHCtDq++np8VRqYQ4HAzFJWAHgwpbc09Py6OLr0tf05u4MCwkIFAnV7gITIykxPzoB/f0E/fgB7NSpuZuO9evo29b0Avz9AAIDKysevtPmJzk5Lj06AP/+9fDuAezSp6aOjOLj6+Do+xgNCBQWEgYD/+Pm7hojIzAsHwMPFu/6/lv9H6HsUGSHAAAAAElFTkSuQmCC", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAIAAACtAwlQAAACW0lEQVQoFQFQAq/9AdW2x/sIH/r38QUUGcrZ8OAPCDAZ+Sv60r/49xoPFADh7OUL/wHLztS13unu5bZACxkQAOYF/xMeHxylwe8jNDD5HQDW696gz8IByNr2AAD8AfTY0N7dFeoBFBQV5vb5yevEBBQUTyFL0vPwGf/iAc3W3PcCFw8KBPb4/vn7/e7z+dbt4vvrxC4H7Jzi/v79DSEG8AHMy70MEBnn9A3Yxb3WztENCgk2UVsADRr3+PkNCgTJ39RJspwBg3huKC4s1NDcNCw3ICAh49nMusrOUGh6DxMR3OPv+Pv/MvDUAZGPlQn89zoyP8/EuhgfICIhGsO2qPgXKExaXAH/+/b17/zh3AE1KiRIPUU2JyYcJCny49jY29n//PGsztuJkIYGCxMHAvoB/O8BRzUjTkda9u71GwX3JTM4BPXqbo6R1+fuWVFEHyQhLDUn8P/UARENDYhzdhwAAdXb0h4LBubo43m2xQoFAnNmXRkwPjc0H/Hz3AEPCgxfQzYnEhDv5+W+2eDT6/Hw+fsIAwFhPiwnTmBMT0/x8OgBGxAQYDgnAvDuotHi4/n7BAEBBwQE/v7+aDYpRFVmJEM/6t3aASkXFmQ5JwTj6+jw9u8AAsnu7h8REUIgI/fq5ik6PQc5M/HczwExHhx4VU0c1dvy9vnD7u4E//1FJij+/vvS2tr4BAD7HhYNIhEBNiIhbzo5H+zs2e7vwejmNxIRDQQDHBob6+Dd5PHx+f3/A1MsATUkJoEjIAT5+bjf2+z5+D8bHQ4GBgIHBB0TFejp6wsFBL8zDlo+ILNSThitAAAAAElFTkSuQmCC", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAIAAACtAwlQAAACW0lEQVQoFQFQAq/9AZ3F/wD/AAAAAAP/AAD+AAD/AAP+AAL+AAH/AAAAAAH9/wMAAQGdxf///gD/9/rsytLX6dPYysIMGSw3NzssMzgDAwAB/gD+/QABncX++dniw5eMxt3EOxAiLi9J9Ckjqq2LQVFtQURJAgEA/vwAAaKK0LmjmvskTBTguxD08Q0nMvwzLvUQBJOZp5CHhA8ODv/9AAFnLmfS8e8+Nm9I7dDE7Nwma2Sxur01XlN4bnRnUFM9TlMA/wABdnCk9PUCQuMG4s2iAgkU7U9LFhohByUP6fbu9tXwNEhEAP4AAZ3D/r+qqOyljYcgTscjKessChILEO0CFgkGB/Hq2jdGRP35AAGLrfWSaDj98Oa5KWvZVEYHSDLUxcWzsNUB8Oc+PzczVEsD/AYBWWSft6NyA/7/sRdVtA33yvzpy+XQ+vv5EAsXWztoGwkOHUxBARsTMvn35f/9/HwSO7L949n05u369gABARUUJoicyQjm5APGzgETCxwGBQ0SBwojEiPu6dbT9eT+/v/9AQAgJUxXZo0hIRMLCQMBFQ0dDTeAPh8ZCAMGA/TntLN78Pv2/wD/LChzEBc2KAoLGwL8ASo2WzRvnSMWAfGy6BM6CpRsPgD8/fr89Cg6g0dFUd7U7Qjy2gE4c9BfXi7l3/vNse382K3Z4bb69dv8/fhii6o8QDeyo+4K6NkBFWToERILGgAAH/b2+dPDydmT/f71FiY9e5eF8e0H5NvxEwMBAYtl4uQCBAD3+P729+Xo0M/ktR48UDc+MEc9JObbAAIAAAQCAOieErT4JFO8AAAAAElFTkSuQmCC"], b_blur: ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAIAAACtAwlQAAACW0lEQVQoFQFQAq/9AQwYIwAGCQAGCQIGCAEFBgAFBQcHByMZGhUXGg0bG+Lw8REVEgEQHStMZGj+/f3q7O3p7e7t7/H9+PYNCwoLDhINGRs3NzBPOS4BJjFCn7GpNx0U/QAA9Pn7AgEBaYqby8XFCRIXhDIgS1BKBCMjATpHW5afkScTDYyLjcjAwSEkIAEeI7fC0QgOE6s1FyY7O/gcJgE+SFl5josN6OCvhHMjEQvxAAPjBQvoDB99Ae4gIBQPJSnz/xABGic1Kj07A9vWRxD8KBoTDBQTytzk5RYhUe3pNi8eBg8K9PQKARYpPCcODxkK/kUR/CMhHAIEAs/j6eYQFW0KARwTAwAGAPP9JQEfN07v7uRDEAFmKTzu/vQcHgCxztrsBQyUWkgM59MA//j1AjcBdFJdTISEvGZdfkR16wPxu9ulz+ny7QIMHx8ZAAQJGvjvSg8NAVw0PBY2MufGu3M0NO8E/Nzt59fx/vH/A9ry+x4hHTYKAAnz+AFmR1LP7eAW/vIUEgoEAP0aBA0JCAv6/wDv9AAEDgsJAwAqHBUBlkFMrPfs/f34OR8TAv39JAgBBwMDuOz75PcDKRkPUQ0HCAkGAYUpK+ciJQMC6zwfFvL/BdXm58Lo99zz/Q0CBCgNBVscEyAQCgGzPDywERICB+lBKSjJ7fikytf++f37+gD//AIiCAQF//5aIhIBlDEyrhEM5wHeLx8oGBIgob3I+/b5+/oAAPsACQEBGQUFIw8DAYssMKcPB+z87BoKCCkVGa/W4fv5/P77AhoCARYGBP0BAuDz+xie38ifOE90AAAAAElFTkSuQmCC", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAIAAACtAwlQAAAB4UlEQVQoFYXBT2iSYRgA8Of51LlSN7eZI00XLEmptQyECbpDERsL+nPYwGDQxeqwdqvLKIIgOlQQrA5hwQ7rUMeCWDSijlGNDHG5dOXcqg2/4d8v3+99nzcQgm7+fshIQivISEIryEhCK8hIQpOUkmtl0lmbtQsNRvgPMpIAIKUUWnn7y4LgpHOy+0I2lw/+QUayUa9kP73KptJr2cxGWTsaChw4EnYeHkVEaMKGIKE3Pi8kVlJrZsG3isVkbnPP/n0nTo0dDI8gIgBgqVJq32mTkhafzHuUcqP6c2m5kHi3Oj4WnLp222A0AQAuvnkbGY4CQG7pQ/rFM7cTCxvqvZfpuce33AMRaMKR0xOzd+94+9wA8Oj6DP3+FvS7P9Z6hkIDg8dPIiIA4M2puG7unr48bbZ3nz8z8SNfSNy/0XUoSkRtRiipm6Km4tzFWLsv0O/pdQZCk7F4eDhy6eqMRPijacrWssthUEDi8yvnPJFofX3Feyz28MH82Qtxa2eHIMG5bqFfu0xVAMTk01nH0KhWKhotnWabg4TknAviREKp57x2EwJi8v1ri333DmSZfN7V57N1OOuVqk6MiJG66vftlYSY+54hLkFC5mvKPxgEqeissa3mELHH2muoqtXa+l9OtOf11gofhwAAAABJRU5ErkJggg=="], a_line: 'major', b_line: 'minor', a_tw: [], b_tw: [] },
    kr8_my_rewards: { week: 33, rank: 9, lifetime: 410, level: 3, gap: null, ends_at: weekEnd, member_no: 1203, founding_no: null, founding_left: 0, floor: 50, ladder: [1200, 550, 400, 300, 200, 150, 100, 100], streak: 2, checked_in_today: true, prizes: [], claims: [], line_linked: true },
    kr8_member_reels: { reels: [], best: null },
    kr8_meet_faces: PEOPLE.slice(0, 5).map((p, i) => ({ photo: P(p[1]), online: i % 2 === 0 })),
    kr8_seats_left: null,
    kr8_reward_start: '2026-11-17T00:00:00+07:00',
    // ── revamp 7 Dec RPCs (API.md); opts.missing=true → 42883 like the live DB before the switch ──
    kr8_rv_rules: { on: true, from: '2026-12-07T00:00:00+07:00', post: { reel: 5, photo: 2, per_day: 2 }, heart: { member: 1, pair_cap_day: 3, burst_n: 20, burst_secs: 60, same_phone_or_network: 0, visitor: 1 }, daily_set: 3, luck: { p1: 75, p3: 22, p10: 3 }, answer_back: { rings: 2, max_per_answer: 10, min_chars: 30 }, question_answers: { min_answers: 2, rings: 2 }, streak: { d3: 3, d7: 10 }, invite: { inviter: 20, friend: 10, first_post: 5, per_day: 5 }, hello_reply: { rings: 2, per_day: 3 }, race: { member_heart_pts: 2, visitor_heart_pts: 2, visitor_cap_per_post_day: 30, top_rings: [10, 6, 3, 3, 3, 2, 2, 1, 1, 1], climber_rings: 5, top_thb: [60, 30, 20] }, weekly_prizes: [1200, 550, 400, 300, 200, 150, 100, 100], rising: { thb: 50, slots: 10, rings: 50 }, seat_min_rings: 50, cashout_min_thb: (() => { try { return 100; } catch { return 100; } })(), connectors_open: false, week_closes: 'Sunday 23:59 Bangkok' , reach: { on: true, r1: 3, r5: 5, n5: 5, cap: 0, top: [10, 6, 3], friends3_n: 3, friends3: 30 } , rv5: { on: true, view: 1, vheart: 2, friend: 25 } },
    kr8_luck_today: (a, M) => (who === 'member' ? { on: true, day, colour: 'yellow', colour_hex: '#f5c400', colour_th: 'เหลือง', prompt_th: 'โชว์อะไรสีเหลืองในวันของคุณ', prompt_en: 'Show something yellow from your day', fortune_th: 'วันนี้จะมีคนใกล้ตัวทำให้คุณยิ้ม', fortune_en: 'Someone near you will make you smile today.', flipped: M._st.flipped, boost: M._st.flipped ? 3 : null, golden: false, posted: !!M._st.posted || M._st2, paid: !!M._st.paid || M._st2,
      week: [6, 5, 4, 3, 2, 1, 0].map((k) => { const d = new Date(now + 7 * 3600e3 - k * 864e5).toISOString().slice(0, 10); return { day: d, colour: 'red', colour_hex: '#e53935', flipped: k === 0 ? M._st.flipped : k <= 2, boost: k <= 2 ? 1 : null, golden: false, paid: k <= 2 && k > 0 }; }) } : { on: true, visitor: true, day, colour: 'yellow', colour_hex: '#f5c400', colour_th: 'เหลือง', prompt_th: 'โชว์อะไรสีเหลืองในวันของคุณ', prompt_en: 'Show something yellow from your day' }),
    kr8_luck_flip: (a, M) => { M._st.flipped = true; return { day, boost: 3, golden: false, colour: 'yellow', colour_hex: '#f5c400', fortune_th: 'วันนี้จะมีคนใกล้ตัวทำให้คุณยิ้ม', fortune_en: 'Someone near you will make you smile today.', already: false, posted: false, paid: false }; },
    kr8_soi_feed: () => ({ items: soiPosts.map((x) => ({ id: x.id, kind: 'soi', author: { id: x.author_id, name: x.name, photo: x.photo, visitor: x.visitor, me: false }, body: x.body, photo: x.media, created_at: x.created_at, day, colour: 'yellow', hearts: x.hearts, liked: x.hearted, replies: x.comments, top: !!x.top_today })), next: null }),
    kr8_soi_questions: () => ({ items: ask.map((q) => ({ id: q.id, author: { id: q.author_id, name: q.author_name, photo: q.author_photo, visitor: q.visitor, me: false }, body: q.body, details: null, created_at: q.created_at, status: 'approved', answers: q.answers, backs: q.hearts, backed: q.hearted, top_answer: { id: q.id + 'a', author: { id: 'x', name: q.top.name, photo: q.top.photo, visitor: false, me: false }, body: q.top.body, backs: 5, backed: false, can_back: who === 'member' } })), next: null }),
    kr8_soi_ask: () => ({ id: 'n1', status: who === 'visitor' ? 'pending' : 'approved', left_today: 2 }),
    kr8_soi_post: () => ({ id: 'n2', status: 'approved', day, luck_paid: 3, first_today: true }),
    kr8_daily_set: (a, M) => (((): boolean => { try { return localStorage.getItem('rvdemo_ds') === 'null'; } catch { return false; } })() ? { on: false } : { on: true, day, flip: !!(M as { _st?: { flipped?: boolean } })._st?.flipped, vote: true, hearts: 2, hearts_goal: 3, done: false, paid: false, rings: 5, posted_today: false, streak: { days: 2, today_counts: false, next_at: 3, next_rings: 3, dots: [6, 5, 4, 3, 2, 1, 0].map((k) => ({ day: new Date(now + 7 * 3600e3 - k * 864e5).toISOString().slice(0, 10), on: k === 1 || k === 2 })) } }),
    kr8_last_week_winners: { week: '2026-11-30', weekly: [[0, 1200], [1, 550], [2, 400]].map(([i, a]) => ({ rank: i + 1, user_id: uid(i), pv: null, first_name: PEOPLE[i][0], amount: a, both: false })), connectors: [] },
    // daily rules v2 (m400): ?d2=1 (remembered) shows the new daily race; default = off like the live DB before the switch
    kr8_race_v2: () => {
      let on = false; try { if (new URLSearchParams(location.search).get('d2') === '1') localStorage.setItem('rvdemo_d2', '1'); on = localStorage.getItem('rvdemo_d2') === '1'; } catch { /* */ }
      if (!on) return { on: false, day };
      const pz = [150, 80, 50, 28, 22, 16, 13, 11, 9, 7, 5, 4, 3, 2];
      // 13 Dec audit: real member photos (lb3/rows.json, promo_ok members) as demo/d2_N.jpg; #1–#3 full icon, #6 a half icon, #4–#5 and #11–#12 free
      const R2 = [['Jasmines', 10, 0, 1], ['เอ็ม', 6, 0, 1], ['Happy', 3, 0, 1], ['Reaper', 3, 1, 0], ['Pichy', 3, 0, 0], ['M.n', 2, 0, 0], ['Nut', 2, 0, 0], ['ŁïpßťiçĶś', 1, 0, 0]];
      const race = EMPTY ? [] : R2;
      let top = 0, rest = 0;
      const rows = race.map(([nm, r, h, f], i) => { let seat = null; if (f && top < 5) seat = ++top; else if (5 + rest < 12) seat = 5 + ++rest;
        const me = who === 'member' && i === 6;
        return { seat, rank: i + 1, rings: r, thb: seat ? pz[seat - 1] : 0, half: !!h, full: !!f, me, member: { id: me ? UIDM : uid(i), name: nm, photo: P(`d2_${i + 1}.jpg`) } }; });
      const me = rows.find((x) => x.me) || (who === 'member' ? { seat: null, rank: null, rings: 0, thb: 0, half: false, full: false } : null);
      const mb = (i) => ({ id: uid(i), name: R2[i][0], photo: P(`d2_${i + 1}.jpg`) });
      // 13 Dec founder: the race closes at 20:00 Bangkok (13:00 UTC); after 20:00 the next race is open
      const c20 = (() => { const t = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), 13); return t > now ? t : t + 864e5; })();
      return { on: true, v: 2, day, final: false, closes_at: new Date(c20).toISOString(), close_hour: 20,
        racing: rows.length, seats: 14, full_seats: 5, prizes: pz, friend_rings: 12, rows, me, cashout_min: 100,
        best: { rings: 10, today: [{ kind: 'soi', votes: 3, body: tx('Found this tiny rooftop bar in Ari, no sign on the door', 'เจอรูฟท็อปบาร์ลับในอารีย์ หน้าร้านไม่มีป้ายเลย'), member: mb(2) }, { kind: 'answer', votes: 2, body: tx('Take the boat from Sathorn pier, 16 baht and no traffic', 'นั่งเรือจากท่าสาทร 16 บาท ไม่ติดรถเลย'), member: mb(4) }],
          yesterday: { kind: 'reason', body: tx('Bang Krachao: fresh air and no traffic fumes', 'บางกระเจ้า อากาศดี ไม่มีควันรถ'), rings: 10, member: mb(3) } } };
    },
    kr8_race_today: () => ({ on: true, day, closes_at: new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), 16, 59, 59)).toISOString(), final: false,
      rows: (EMPTY ? [] : [48, 40, 31, 22, 18, 15, 12, 10, 9, 7, 5, 3]).map((pt, i) => { const pp = PEOPLE[i] || [['Bee', PL('ari'), ''], ['Kai', PL('siam-square'), '']][i - 10]; const me = false; return { rank: i + 1, member: { id: me ? UIDM : uid(i), name: me ? 'Fah' : pp[0], photo: P(pp[1]) }, points: pt, member_hearts: Math.floor(pt / 2.4), visitor_hearts: pt % 5, rings: pt > 0 ? [10, 6, 3, 3, 3, 2, 2, 1, 1, 1][i] : 0, thb: [60, 30, 20][i] || 0, me, rt: [14, 9, 12, 5, 8, 3, 6, 2, 4, 3, 7, 4][i] }; }),   // round 21: everyone active today (2 with Rings only)
      climber: { member: { id: uid(5), name: 'Yui', photo: P('yui.jpg') }, points: 22, rings: 5 }, me: who === 'member' ? { rank: 13, points: 2, next_rank: 12, to_next: 2, rings: 0, thb: 0 } : null }),
    kr8_saved_balance: { balance_thb: 90, cashout_min_thb: (() => { try { return 100; } catch { return 100; } })(), step_thb: 50, auto: true, next_pay_thb: 0, can_cash_out: false, history: [{ at: new Date(now - 864e5).toISOString(), kind: 'race', day, rank: 1, thb: 60 }, { at: new Date(now - 3 * 864e5).toISOString(), kind: 'race', day, rank: 2, thb: 30 }] },
    // round 23 (m324): this week's NEW friends as circles (stayed = 3 task days); Nut 4/4, others 0-3
    kr8_board_friends: (() => { const fp = ['em.jpg', 'q1.jpg', 'jas.jpg', 'nut.jpg', 'p_field.jpg', 'q2.jpg'].map(P);
      const pat = [[1, 1, 1, 1], [1, 1, 1, 0], [1, 1], [1, 0, 0], [0, 0], [1], [0], [], [1, 0], [], [0], []];
      const extra = [3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];   // round 25: no cap — Nut has 7 new friends, Jasmines 4
      return { rows: [...pat.map((f, i) => ({ user_id: uid(i), n: f.length + extra[i], stayed: f.filter(Boolean).length + (i === 0 ? 1 : 0), friends: f.slice(0, 3).map((st, k) => ({ photo: fp[(i + k) % fp.length], stayed: !!st })) })),
        { user_id: UIDM, n: GATE.a + GATE.p, stayed: GATE.a, friends: GATE.friends.slice(0, 3).map((f) => ({ photo: P(f.photo), stayed: f.active })) }] }; })(),
    kr8_gate_me: { rings_week: GATE.r, need: 50, left: Math.max(0, 50 - GATE.r), unlocked: GATE.r >= 50, pct: Math.min(100, GATE.r * 2), friends_week: GATE.a, min_friends: 4, friends_pending: GATE.p, active_days: 1 },
    kr8_gate_friends_me: { friends: GATE.friends.map((f) => ({ ...f, photo: P(f.photo) })), min_friends: 4, active_days: 1 },
    kr8_fair_play_me: { day, counted: 18, held: 2, held_by: { pair_cap: 0, same_phone: 2, burst: 0, no_face_check: 0 }, visitor_hearts: 6, visitor_held: 0, line_en: 'Today: 18 hearts counted · 2 held (same phone)', line_th: 'วันนี้: นับ 18 หัวใจ · พัก 2 (เครื่องเดียวกัน)' },
    kr8_visitor_me: { signed_in: who !== 'out', member: who === 'member', visitor: who === 'visitor', line: true, questions_left_today: 3, first_question_held: true },
    kr8_rv5_people: (a) => (a && a.p_scope === 'day' ? { on: true, scope: 'day', me: 2, rows: [] }   // round 10 (m318)
      : { on: true, scope: 'week', me: 3, rows: [31, 24, 18, 12, 9, 7, 5, 4, 3, 2, 1, 1].map((n, i) => ({ user_id: i === 8 && member ? UIDM : uid(i), people: n, views: n, vhearts: 0, friends: [5, 4, 4, 3, 2, 1, 1, 0, 1, 0, 0, 0][i] })) }),
    kr8_reach_today: { on: true, day: '2026-12-07', views: 2, reach1: 3, reach5: 5, reach5_n: 5, paid1: true, paid5: false,   // round 9 (m317)
      top: [{ rk: 1, name: 'Nut', photo: P('nut.jpg'), views: 14, me: false, rings: 10 }, { rk: 2, name: 'Jasmines', photo: P('jas.jpg'), views: 9, me: false, rings: 6 }, { rk: 3, name: 'Ploy', photo: P('q1.jpg'), views: 6, me: false, rings: 3 }] },
    kr8_reach_me: { member: true, push: false, line: false, line_linked: false, male: false, need: true },   // round 8 (m316) alerts button
    kr8_visitor_hearts_me: { on: true, week: 12, today: 3, accepted_week: 0 },   // round 7 (m315) Me line
    // round 14 (phone audit #2): the demo had no kr8_profile, so tapping a person showed "Something went wrong" (live has kr8_profile(uuid))
    kr8_profile: (a) => { const id = String((a && a.p_user) || ''); if (!id || id === UIDM) return null; const i = Math.max(0, Array.from({ length: 12 }, (_, k) => uid(k)).indexOf(id)); const pp = PEOPLE[i % PEOPLE.length];
      return { user_id: id || uid(i), first_name: pp[0], photo: P(pp[1]), langs: ['th', 'en'], bio: '', area: pp[2], who: 'local', verified: true, ig_handle: null, interests: [],
        member_no: String(100 + i), online: i % 3 === 0, here: false, mine: false, level: { level: 'anchan', posts: 3, visits: 0, points: 12, next: 'tea', need_points: 20, pct: 40 },
        followers: 12 + i, following: 8, likes: 40, gifts: 0, i_follow: false, follows_me: false, reels: [] }; },
    kr8_profile_visitors: { on: true, new_count: 2, seen_at: null, items: [
      { user_id: uid(0), verified: true, name: 'Nut', photo: P('nut.jpg'), label_en: 'Nut', label_th: 'Nut', times: 2, new: true, last_at: new Date(now - 3600e3).toISOString() },
      { user_id: uid(3), verified: true, name: 'Mint', photo: P(PL('siam-square')), label_en: 'Mint', label_th: 'Mint', times: 1, new: true, last_at: new Date(now - 5 * 3600e3).toISOString() },
      { user_id: null, verified: false, name: null, photo: null, label_en: 'Someone new', label_th: 'คนใหม่', times: 1, new: false, last_at: new Date(now - 864e5).toISOString() },
      { user_id: uid(6), verified: true, name: 'Ton', photo: P(PL('charoen-krung')), label_en: 'Ton', label_th: 'Ton', times: 3, new: false, last_at: new Date(now - 2 * 864e5).toISOString() } ] },
    kr8_profile_visitors_seen: { seen_at: new Date(now).toISOString(), new_count: 0 }, kr8_profile_view: { on: true, recorded: true },
    _st: { flipped: (() => { try { return /^[12]$/.test(localStorage.getItem('rvdemo_flipped') || ''); } catch { return false; } })() } as { flipped: boolean; posted?: boolean; paid?: boolean },
    _st2: (() => { try { return localStorage.getItem('rvdemo_flipped') === '2'; } catch { return false; } })(),
    ...(opts.soi || {}),
    _soiPosts: soiPosts, _ask: ask, _day: day,
    // round 22 (m323): the demo kr8-ask-translate answers (Soi posts are mixed Thai / English, like the live Soi)
    _tr: { 's:s1': { th: 'อ่างเก็บน้ำตอนห้าโมงเย็น ทุกอย่างกลายเป็นสีทองอยู่สิบนาที' }, 's:s2': { en: 'Gold everywhere at Wat Kanlayanamit. Quiet in the morning, go before 9.' },
      's:s3': { en: 'My Grab driver wore a yellow shirt that matched my umbrella exactly. We both laughed for a whole soi' },
      'q:a1000000-0000-4000-8000-000000000002': { en: "A friend visits for one day. Where would you take them that isn't a tourist spot?" },
      'a:a1000000-0000-4000-8000-000000000002a': { en: 'Talat Noi in the morning, then the river ferry to Nonthaburi market. Cheap and very local.' } } as Record<string, { en?: string; th?: string }>,
  };
  // 21 Dec: the Today ring and its screen (Today board + Tools) on the demo site too, with the day's real Siam picks
  M.kr8_today_list = { day: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), area: 'siam', plans: null, picks: [{ id: 'feb50a85', area: 'siam', title_en: 'centralwOrld free countdown gigs', title_th: 'centralwOrld free countdown gigs', venue_en: 'centralwOrld', venue_th: 'centralwOrld', lat: null, lng: null, maps_url: 'https://www.google.com/maps/dir/?api=1&destination=centralwOrld+Bangkok', start_time: null, end_time: null, time_en: 'Nightly Dec 21–30', time_th: 'Nightly Dec 21–30', price_en: 'Free', price_th: 'Free', tip_by: 'mango', tip_en: 'Night one of free gigs until Dec 30. Check who is on before you go.', tip_th: 'Night one of free gigs until Dec 30. Check who is on before you go.', photo_path: '/assets/hoods/siam.webp', plan: null }, { id: 'aee7f21c', area: 'siam', title_en: 'The Magical Troop at Paragon', title_th: 'The Magical Troop at Paragon', venue_en: 'Siam Paragon', venue_th: 'Siam Paragon', lat: null, lng: null, maps_url: 'https://www.google.com/maps/dir/?api=1&destination=Siam+Paragon+Bangkok', start_time: null, end_time: null, time_en: 'Dec 21–31', time_th: 'Dec 21–31', price_en: null, price_th: null, tip_by: 'kaew', tip_en: 'Day one of performers across the mall. Every floor gets a show.', tip_th: 'Day one of performers across the mall. Every floor gets a show.', photo_path: '/assets/hoods/siam.webp', plan: null }, { id: '01076fec', area: 'siam', title_en: 'Onederous Christmas Market', title_th: 'Onederous Christmas Market', venue_en: 'One Bangkok Park', venue_th: 'One Bangkok Park', lat: null, lng: null, maps_url: 'https://www.google.com/maps/dir/?api=1&destination=One+Bangkok+Park+Bangkok', start_time: null, end_time: null, time_en: 'Until Dec 25', time_th: 'Until Dec 25', price_en: null, price_th: null, tip_by: 'kaew', tip_en: 'Christmas market in the park. Go in the cool evening.', tip_th: 'Christmas market in the park. Go in the cool evening.', photo_path: '/assets/hoods/siam.webp', plan: null }] };
  M.kr8_today_list_guest = { ...M.kr8_today_list, picks: M.kr8_today_list.picks.map(({ plan, ...k }) => k), plans: { n: 0, faces: [] } };   // m471: guests get the picks only
  return M;
}
