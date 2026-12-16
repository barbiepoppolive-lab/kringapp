/** m305 harness (screenshots only, never deployed): the Connectors rule texts before / after Mon 7 Dec 00:00 Bangkok.
 *  ?lang=th|en &v2=0|1 &view=board|how|invite|rows|prizes|htw|faq */
import { createRoot } from 'react-dom/client';
import '../src/v8/fonts-v8.css';
import '../src/v8/v8.css';
import '../src/v8/kx.css';
import '../src/v8/conn.css';
import '../src/v8/ret10.css';
const q = new URLSearchParams(location.search);
const lang = q.get('lang') === 'th' ? 'th' : 'en';
const v2 = q.get('v2') === '1';
const view = q.get('view') || 'board';
const realNow = Date.now.bind(Date);
const shift = (v2 ? Date.parse('2026-12-07T03:00:00Z') : Date.parse('2026-12-05T03:00:00Z')) - realNow();
Date.now = () => realNow() + shift;
(window as unknown as { fetch: unknown }).fetch = () => Promise.reject(new Error('offline harness'));
const [{ ConnBoard, ConnHowSheet, ConnInviteSheet, PrizesBlock, ConnSheetRows }, { HowToWinSheet }, { faqById }] =
  await Promise.all([import('../src/v8/V5Conn'), import('../src/v8/V5Ret10'), import('../src/v8/helpFaq')]);
const no = () => undefined;
const f = (id: string, name: string, active: boolean, days: number) => ({ user_id: id, pv: null, first_name: name, days, active, joined_at: '2026-12-03T05:00:00Z', this_week: active });
const d = {
  on: true, week_start: '2026-11-29T17:00:00Z', ends_at: '2026-12-06T17:00:00Z', prizes: [400, 250, 150, 100], min_active: 3, min_rings: 25, task_days: 3,
  return_days: 2, friend_face: 10, friend_post: 10, friend_week_max: 5,
  rows: [{ rank: 1, user_id: 'a', first_name: 'Ploy', pv: null, n: 3, rings: 68, qualified: true, is_me: false, prize: 400, needs: null, faces: [], faces_n: 3 },
    { rank: 2, user_id: 'me', first_name: 'Mint', pv: null, n: 2, rings: 41, qualified: false, is_me: true, prize: 0, needs: null, faces: [], faces_n: 2 }],
  me: { rank: 2, n: 2, qualified: false, rings: 41, above: { rank: 1, n: 3 }, friend_rings: 20, paid_partner: false },
  friends: [f('f1', 'Fon', true, 2), f('f2', 'Beam', true, 2), f('f3', 'Nut', false, 1)], brought: 3,
  w50: { target: 50, slots: 10, amount: 50, left: 6, mine: false, new: false },
};
const faq = faqById('connectors')!;
const el = {
  board: <ConnBoard lang={lang} d={d as never} onPerson={no} onInvite={no} />,
  how: <ConnHowSheet lang={lang} d={d as never} onClose={no} onWeekly={no} />,
  invite: <ConnInviteSheet lang={lang} d={d as never} onClose={no} onShare={no} onLine={no} onFacebook={no} onCopy={no} onReel={no} onStory={no} />,
  rows: <div style={{ padding: 16 }}><ConnSheetRows lang={lang} d={d as never} onInvite={no} onPrizes={no} /></div>,
  prizes: <div style={{ padding: 16 }}><PrizesBlock lang={lang} d={d as never} ladder={[1000, 600, 400, 300, 200, 150, 100, 50]} floor={25} myRank={null} /></div>,
  htw: <HowToWinSheet lang={lang} uid={null} latestReel={null} onClose={no} onAct={no} />,
  faq: <div style={{ padding: 20, color: '#fff', font: '600 15px/1.5 system-ui' }}><b>{lang === 'th' ? faq.qTh : faq.qEn}</b><p>{lang === 'th' ? faq.aTh : faq.aEn}</p></div>,
}[view];
createRoot(document.getElementById('root')!).render(
  <div className="v8-app-root" lang={lang} style={{ position: 'relative', width: '100vw', minHeight: '100vh' }}>{el}</div>,
);
