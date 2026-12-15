/**
 * patch13 QA harness (dev only, never built into dist): the REAL screens for the 15 Dec live-test faults, with the kr8_* answers served
 * by Playwright route interception (harness/patch13-shots.cjs). ?item=me | daily | rewards | twins | wall
 */
import '../src/index.css';
import '../src/v8/fonts-v8.css';
import '../src/v8/v8.css';
import '../src/v8/kx.css';
import '../src/v8/rv2.css';
import '../src/v8/rv4.css';
import '../src/v8/glass.css';
import '../src/v8/appFix4dec.css';
import '../src/v8/waves/qaFix.css';
import '../src/v8/qaFix5dec.css';
import '../src/v8/revamp7.css';
import '../src/v8/revamp7.css';
import '../src/v8/balanced9.css';
import '../src/v8/lbfix9.css';
import '../src/v8/calm9.css';
import '../src/v8/polish9.css';
import '../src/v8/engage9.css';
import { createRoot } from 'react-dom/client';
import { setD2ForTest } from '../src/v8/d2Switch';
import { setRv7ForTest } from '../src/v8/revamp7';
import { MeV2 } from '../src/v8/MeV2';
import { YearRecapLine } from '../src/v8/yearRecap';
import { TasksSheetA } from '../src/v8/waves/TasksA';
import { ThisOrThatCard, tasksRefresh } from '../src/v8/V5Tasks';
import { VoteTwinsRow } from '../src/v8/VoteTwins';
import { TotNext9 } from '../src/v8/totNext9';
import { RewardsPage } from '../src/v8/V5KxRewards';
import { RINGS } from '../src/v8/rewardsConfig';
import { loadV5Lang, V5_L, KX_L } from '../src/v8/v5Strings';
import type { V5Profile } from '../src/v8/v5Live';

const q = new URLSearchParams(location.search);
const lang = q.get('lang') || 'en';
const item = q.get('item') || 'me';
document.documentElement.classList.add('rv7');
setD2ForTest(true);
setRv7ForTest(true);
await loadV5Lang(lang);
if (item === 'daily') await tasksRefresh();   // the app fills the tasks store before the sheet opens
const L = (en: string) => ((V5_L[lang] && V5_L[lang][en]) || (KX_L[lang] && KX_L[lang][en]) || en);
const Lf = (en: string, ...a: string[]) => a.reduce((x, v, i) => x.replace(`{${i}}`, v), L(en));
const no = () => undefined;
const bg = { background: "#0B0A12 url('/src/v8/art/b9/me-sky.webp') center top/cover", minHeight: '100vh' };
const p = { user_id: 'qa-737', first_name: 'Mint', photo: '/harness/img/mint.jpg', langs: ['EN', 'TH'], bio: '', area: 'Bangkok', who: 'local', verified: true, ig_handle: null, interests: [],
  member_no: '00737', online: true, here: false, mine: true, level: null, followers: 4, following: 3, likes: 0, gifts: 0, i_follow: false, follows_me: false, reels: [] } as unknown as V5Profile;
const rewards = { week: 1, rank: 1, lifetime: 1, level: 1, gap: null, ends_at: new Date(Date.now() + 864e5).toISOString(), member_no: 737, founding_no: null, founding_left: 0, floor: 25,
  rules: { ...RINGS }, ladder: [], streak: 1, checked_in_today: true, prizes: [], claims: [] };

function App() {
  if (item === 'me') return (
    <div className="v8-app-root" style={{ position: 'relative', width: '100vw', minHeight: '100vh' }}>
      <MeV2 lang={lang} L={L} p={p} kx={null} week={null} tasks={null} reelsSlot={null} reelCount={1} pReady
        recapSlot={<YearRecapLine row lang={lang} name="Mint" onShare={no} load={async () => ({ year: 2026, reels: 4, rings: 312, friends: 2 })} />}
        onPost={no} onRanking={no} onTasks={no} onEdit={no} onShare={no} onCode={no} onSettings={no} onActivity={no} onHelp={no} onTraveller={no} onFriends={no} onSaved={no} />
    </div>
  );
  if (item === 'daily') return <div className="v8-app-root" style={bg}><TasksSheetA lang={lang} onClose={() => { document.body.dataset.closed = '1'; }} onAsk={no} onFace={no} /></div>;
  if (item === 'rewards') return <div className="v8-app-root" style={bg}><RewardsPage L={L} Lf={Lf as never} lang={lang} data={rewards as never} onBack={no} onClaim={no} onCode={no} onHistory={no} onRanking={no} onMath={no} /></div>;
  if (item === 'twins') return (
    <div className="v8-app-root" style={bg}>
      <div className="at-list" style={{ paddingTop: 12, width: '100%' }}>
        <TotNext9 lang={lang} voted />
        <VoteTwinsRow lang={lang} L={L} area={(a) => a} onHi={no} toast={no} parrots={{ uid: 'qa-737', onParrot: no }} />
      </div>
    </div>
  );
  return (
    <div className="v8-app-root" style={bg}>
      <div className="at-list" style={{ paddingTop: 0, width: '100%' }}><ThisOrThatCard lang={lang} inline /></div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
