/**
 * 15 Dec Me preview (dev only, never built into dist): the REAL Me v2 (rv7) with the new level ring, and ?lay=v1|v2 for the
 * "less clutter" proposal (none = today's Me). ?who=active|new|lv1. kr8_* answers come from Playwright routes (harness/me15-shots.cjs).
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
import '../src/v8/balanced9.css';
import '../src/v8/lbfix9.css';
import '../src/v8/calm9.css';
import '../src/v8/polish9.css';
import '../src/v8/engage9.css';
import { createRoot } from 'react-dom/client';
import { setD2ForTest } from '../src/v8/d2Switch';
import { setRv7ForTest } from '../src/v8/revamp7';
import { MeV2 } from '../src/v8/MeV2';
import { setMeLayoutForTest, type MeLayout } from '../src/v8/MeLayout15';
import { YearRecapLine } from '../src/v8/yearRecap';
import { loadV5Lang, V5_L, KX_L } from '../src/v8/v5Strings';
import type { V5Profile } from '../src/v8/v5Live';

const q = new URLSearchParams(location.search);
const lang = 'en';
const lay = q.get('lay');
setMeLayoutForTest(lay === 'v1' || lay === 'v2' ? (lay as MeLayout) : null);
document.documentElement.classList.add('rv7');
setD2ForTest(true);
setRv7ForTest(true);
await loadV5Lang(lang);
const L = (en: string) => ((V5_L[lang] && V5_L[lang][en]) || (KX_L[lang] && KX_L[lang][en]) || en);
const no = () => undefined;
const k = q.get('who') || 'active';
const who = k === 'active' ? { first_name: 'Ploy', photo: '/harness/img/ploy.jpg', followers: 38, reels: 6 }
  : k === 'lv1' ? { first_name: 'Nat', photo: '/harness/img/nat.jpg', followers: 9, reels: 2 }
  : { first_name: 'Mint', photo: '/harness/img/mint.jpg', followers: 2, reels: 0 };
const p = { user_id: 'qa-' + k, first_name: who.first_name, photo: who.photo, langs: ['EN', 'TH'], bio: '', area: 'Ari', who: 'local', verified: true, ig_handle: null, interests: [],
  member_no: '00737', online: true, here: false, mine: true, level: null, followers: who.followers, following: 3, likes: 0, gifts: 0, i_follow: false, follows_me: false, reels: [] } as unknown as V5Profile;
createRoot(document.getElementById('root')!).render(
  <div className="v8-app-root" style={{ position: 'relative', width: '100vw', height: '100vh' }}>
    <section id="s-me" className="v8-screen active" style={{ position: 'absolute', inset: 0, overflowY: 'auto' }}>
      <MeV2 lang={lang} L={L} p={p} kx={null} week={null} tasks={null} reelsSlot={null} reelCount={who.reels} pReady joinedAt="2026-11-02T00:00:00Z"
        recapSlot={<YearRecapLine row lang={lang} name={who.first_name} onShare={no} load={async () => ({ year: 2026, reels: who.reels + 3, rings: 2640, friends: who.followers })} />}
        onPost={no} onRanking={no} onTasks={no} onEdit={no} onShare={no} onCode={no} onSettings={no} onActivity={no} onHelp={no} onTraveller={no} onFriends={no} onSaved={no}
        onPrizes={no} onShareApp={no} />
    </section>
  </div>,
);
