// Builds the fixture JSONs from what the admin RPCs returned on 8 Dec 2026 (read through an always-rolled-back admin session).
// Photos are left out on purpose (30 KB each); ids of members are kept real where the RPC gave them, short rows are expanded here.
const fs = require('fs');
const here = __dirname;
const uuidFor = (no) => `00000000-0000-4000-8000-${String(no).padStart(12, '0')}`;
const iso = (c) => `2026-${c.slice(0, 2)}-${c.slice(2, 4)}T${c.slice(4, 6)}:${c.slice(6, 8)}:00+00:00`;
const rows = fs.readFileSync(`${here}/rows.txt`, 'utf8').trim().split('|').map((r) => { const [at, country, pages, ref, referrer] = r.split(','); return { sid: 's', at: iso(at), country: country === '-' ? null : country, pages: Number(pages), ref: ref === '-' ? null : ref, path: null, referrer: referrer === '-' ? null : referrer }; });
const d = (t, n) => ({ t, n });
const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'].map((x) => `${x}T17:00:00+00:00`);
const L = (no, name, joined, code, verified, face) => ({ user_id: uuidFor(no), no, name, photo: null, joined_at: iso(joined), verified, face, code });
const home7 = {
  at: '2026-12-08T09:35:45.740705+00:00', days: 7, unit: 'day', since: '2026-12-01T17:00:00+00:00',
  faces: { passed: 32, pending: 0, refused: 6, cards: [] },
  rings: { total: 2020, earners: 45, top: [], by_reason: [{ n: 444, rings: 979, reason: 'task' }, { n: 31, rings: 330, reason: 'invite' }, { n: 30, rings: 300, reason: 'invite_welcome' }, { n: 25, rings: 127, reason: 'daily_top' }, { n: 38, rings: 76, reason: 'hello_reply' }] },
  members: { new: 44, prev: 72, total: 231, daily: [6, 5, 1, 5, 26, 0, 1].map((n, i) => d(days[i], n)),
    latest: [[1450, 'Aowkjsj', '12080525', 'pwa', 'approved'], [1447, 'Crap', '12061652', 'k00019', 'rejected'], [1445, 'Wi', '12061638', 'k00019', 'approved'], [1444, 'เก้าเก้า', '12061633', 'k00019', null], [1443, 'หอม', '12061624', 'k00019', 'approved'], [1442, 'กวิน', '12061613', 'k00019', 'approved'], [1441, 'ɢεαя', '12061607', 'k00019', 'approved'], [1440, 'น้ำ', '12061601', 'k00019', 'approved']].map(([no, name, j, code, face]) => L(no, name, j, code, face === 'approved', face)) },
  activity: { chats: 271, posts: 180, votes: 78, answers: 108, active: 84, active_7d: 84, active_30d: 212, active_today: 13, daily: [23, 23, 22, 29, 56, 25, 13].map((n, i) => d(days[i], n)) },
  visitors: { total: 302, truncated: false, rows, daily: [22, 65, 59, 38, 90, 14, 14].map((n, i) => d(days[i], n)) },
};
const home1 = { ...home7, days: 1, unit: 'hour', rings: { total: 104, earners: 8, top: [[953, 'เอ็ม', 18], [1424, 'คลอง', 18], [1450, 'Aowkjsj', 18], [822, 'Happy Linn Linn แฮปปี้หลินหลิน', 17], [19, 'Nut', 16]].map(([no, name, rings]) => ({ user_id: uuidFor(no), no, name, rings })), by_reason: [{ n: 39, rings: 74, reason: 'task' }, { n: 4, rings: 12, reason: 'daily_set' }, { n: 2, rings: 6, reason: 'reach_quest' }, { n: 2, rings: 4, reason: 'hello_reply' }, { n: 2, rings: 4, reason: 'q_answered' }, { n: 2, rings: 2, reason: 'luck' }, { n: 1, rings: 2, reason: 'answer_back' }] } };
const mem = fs.readFileSync(`${here}/members.txt`, 'utf8').trim().split('|').map((r) => { const [no, name, j, code, ver, face, posted, ino, iname] = r.split(','); return { user_id: uuidFor(Number(no)), no: Number(no), name, joined_at: iso(j), code: code === '-' ? null : code, verified: ver === 'true', face: face === '-' ? null : face, posted: posted === 'true', inviter: ino === '-' ? null : { user_id: uuidFor(Number(ino)), no: Number(ino), name: iname } }; });
const overview = {
  at: '2026-12-08T09:34:59.184132+00:00', today: '2026-12-08', week_start: '2026-12-06T17:00:00+00:00',
  funnel: { today: { visitors: 14, joined: 1, face_passed: 1, first_post: 1 }, yesterday: { visitors: 14, joined: 0, face_passed: 0, first_post: 0 } },
  rings_daily: [262, 305, 199, 227, 598, 325, 104].map((n, i) => d(days[i], n)), recent_members: mem,
  prize_watch: { min_friends: 4, places: 8, rows: [[74, '$Jasmines$🌟', 1, 112], [822, 'Happy Linn Linn แฮปปี้หลินหลิน', 2, 56], [19, 'Nut', 3, 41], [135, 'M.n', 4, 36], [953, 'เอ็ม', 5, 34], [783, 'C', 6, 32], [76, 'Reaper', 7, 19], [1409, 'แหลม', 8, 13]].map(([no, name, rank, rings]) => ({ user_id: uuidFor(no), no, name, rank, rings, friends: 0 })) },
};
fs.writeFileSync(`${here}/home7.json`, JSON.stringify(home7)); fs.writeFileSync(`${here}/home1.json`, JSON.stringify(home1)); fs.writeFileSync(`${here}/overview.json`, JSON.stringify(overview));

// paused accounts: the ones nobody has dealt with (real list) + the ones already warned / removed (names, rings, state as returned)
const pa = (no, name, joined, reasons, o = {}) => ({ user_id: uuidFor(no), no, name, photo: null, joined_at: iso(joined), ghost: false, kinds: ['ban'], reasons, rings_week: 0, rings_total: 0, prizes: 0, selfie_path: null, phone: [], warned_at: null, ...o });
const ph = (nos) => nos.map((n) => ({ user_id: uuidFor(n), no: n }));
const paused = { at: '2026-12-08T09:37:01.210992+00:00', accounts: [
  pa(1443, 'หอม', '12061624', ['Card photo shows a child'], { rings_total: 10 }),
  pa(669, 'ดา', '11221556', ['Same face as #? (AWS 100%) · refused automatically'], { phone: ph([664, 679, 770]), rings_total: 1 }),
  pa(664, 'dada', '11221536', ['Same face as #? (AWS 100%) · refused automatically'], { phone: ph([669, 679, 770]) }),
  pa(632, 'Hahaha', '11221202', ['Same face as #90 on the same phone (AWS 99%) — second account']),
  pa(630, 'Pptasit', '11221151', ['Same face as #90 (AWS 100%) · refused automatically']),
  pa(307, '🩵', '11200633', ['Same face as #23 (AWS 100%) · refused automatically']),
  pa(257, 'Hh6x4a3', '11192134', ['Same face as #130 (AWS 100%) · refused automatically'], { phone: ph([130, 161, 182, 261, 680]) }),
  pa(156, 'บีบี', '11191446', ['Card photo shows a child']),
  pa(141, 'เยี่ยน', '11191222', ['Card photo shows a child'], { rings_total: 10 }),
  pa(139, 'คร่ะ', '11191221', ['Card photo shows a child'], { rings_total: 10 }),
  pa(1450, 'Aowkjsj', '12080525', ['Founder 8 Dec: profile photo is an ID card; off boards until a real photo'], { warned_at: '2026-12-08T08:50:48+00:00', rings_week: 18, rings_total: 18 }),
  pa(1425, 'อาม', '12061135', ['Shared phone: warned, use your own phone'], { warned_at: '2026-12-08T08:51:07+00:00', rings_week: 9, rings_total: 21, phone: ph([953, 1423, 1424]) }),
  pa(1424, 'คลอง', '12061039', ['Photo does not match a male member; off boards'], { warned_at: '2026-12-08T08:51:11+00:00', rings_week: 23, rings_total: 40, phone: ph([953, 1423, 1425]) }),
  pa(1423, 'Md', '12060930', ['Hidden after the same-person check'], { ghost: true, kinds: ['ban', 'hidden'], warned_at: '2026-12-08T08:51:13+00:00' }),
  pa(998, 'Garfair', '12031520', ['Same face as #764 (AWS 100%) · refused automatically'], { ghost: true }),
  pa(963, 'Happy Linn', '12021405', ['Same face as #822 (AWS 100%) · refused automatically'], { ghost: true }),
  pa(923, 'Ian', '11301802', ['Same face as #898 (AWS 100%) · refused automatically'], { ghost: true }),
] };
const pg = (key, sev, reviewed, last, accs) => ({ key, n: accs.length, severity: sev, first_at: iso(last), last_at: iso(last), opened_each_other: true, reviewed, accounts: accs.map(([no, name, ghost, face, ver, rw, pr, prc, pl, j]) => ({ user_id: uuidFor(no), no, name, photo: null, joined_at: iso(j), last_active_at: null, verified: ver, face, ghost, rings_week: rw, prizes: pr, prizes_claimed: prc, in_places: pl })) });
const phone = { at: '2026-12-08T09:37:01+00:00', groups: [
  pg('g130', 'red', false, '12040354', [[130, 'Hjjgs', false, 'approved', true, 1, 1, 1, false, '11191141'], [161, 'Gsjsk', true, 'approved', true, 0, 0, 0, false, '11191515'], [182, 'ice', false, 'approved', true, 0, 0, 0, false, '11191722'], [257, 'Hh6x4a3', false, 'rejected', false, 0, 0, 0, false, '11192134'], [261, 'ศศิธร.💸💝', false, 'approved', true, 0, 1, 0, false, '11200240'], [680, 'Ajjsksksk', false, 'approved', true, 0, 0, 0, false, '11230154']]),
  pg('g90', 'red', false, '12061701', [[90, 'Guy', false, 'approved', true, 0, 2, 2, false, '11190005'], [91, 'Kim', false, null, false, 0, 0, 0, false, '11190015'], [94, 'G', false, null, false, 0, 0, 0, false, '11190023'], [507, 'KNP', false, null, false, 0, 0, 0, false, '11210450'], [622, 'kjjaa', false, null, false, 0, 0, 0, false, '11220543']]),
  pg('g953', 'red', false, '12070733', [[953, 'เอ็ม', false, 'approved', true, 46, 2, 2, true, '12020457'], [1423, 'Md', true, 'rejected', false, 0, 0, 0, false, '12060930'], [1424, 'คลอง', false, 'approved', true, 23, 0, 0, true, '12061039'], [1425, 'อาม', false, 'approved', true, 9, 0, 0, false, '12061135']]),
  pg('g664', 'red', false, '12061701', [[664, 'dada', false, 'rejected', false, 0, 0, 0, false, '11221536'], [669, 'ดา', false, 'rejected', false, 0, 0, 0, false, '11221556'], [679, 'Lila', false, 'approved', true, 0, 0, 0, false, '11221648'], [770, 'Charinee', false, null, false, 0, 0, 0, false, '11270933']]),
  pg('g118', 'red', false, '12061701', [[118, 'Kunniti', false, 'approved', true, 0, 1, 1, false, '11190943'], [558, 'Homm', false, null, false, 0, 0, 0, false, '11211435']]),
  pg('g856', 'amber', false, '12061701', [[856, 'Arif', false, null, false, 0, 0, 0, false, '11290404'], [884, 'กัน', false, 'approved', true, 0, 0, 0, false, '11291310']]),
  pg('g764', 'red', true, '12061701', [[764, 'Garfair', false, 'approved', true, 0, 0, 0, false, '11260101'], [995, 'Garfair', true, 'rejected', false, 0, 0, 0, false, '12031504'], [998, 'Garfair', true, 'rejected', false, 0, 0, 0, false, '12031520']]),
  pg('g822', 'red', true, '12061701', [[822, 'Happy Linn', false, 'approved', true, 47, 2, 2, true, '11201400'], [963, 'Happy Linn', true, 'rejected', false, 0, 0, 0, false, '12021405']]),
] };
const queue = { badge: 0, total: 33, items: [], robots: { n: 7, items: [] } };
for (const [k, v] of Object.entries({ paused, phone, queue })) fs.writeFileSync(`${here}/${k}.json`, JSON.stringify(v));
console.log(rows.length, mem.length);
