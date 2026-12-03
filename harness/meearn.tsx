/** Me tab harness (screenshot of the "Earned from friends' trips" line): the real MeView with a fixed profile. ?lang=th */
import { createRoot } from 'react-dom/client';
import '../src/v8/fonts-v8.css';
import '../src/v8/v8.css';
import { MeView } from '../src/v8/V5Me';
import { V5_L, KX_L } from '../src/v8/v5Strings';
import type { V5Profile } from '../src/v8/v5Live';
const lang = new URLSearchParams(location.search).get('lang') === 'th' ? 'th' : 'en';
const L = (s: string) => (lang === 'th' ? V5_L.th[s] || KX_L.th[s] || s : s);
const Lf = (s: string, ...a: string[]) => a.reduce((x, v, i) => x.replace(`{${i}}`, v), L(s));
const p = { user_id: 'me', first_name: 'Ploy', photo: null, langs: ['TH', 'EN'], bio: '', area: 'Ari', who: 'local', verified: true, ig_handle: 'ploy.bkk', interests: [],
  member_no: '00037', online: true, here: false, mine: true, level: { level: 'tea', posts: 3, visits: 0, points: 15, next: 'pandan', need_points: 10, pct: 60 },
  followers: 214, following: 88, likes: 1320, gifts: 0, i_follow: false, follows_me: false, reels: [{ id: 'r1', poster_path: 'x.jpg', status: 'approved', likes: 4 }] } as unknown as V5Profile;
const kx = { member_no: 37, ig_handle: 'ploy.bkk', tiktok_handle: null, lifetime: 420, level: 1, week: 31, week_rank: 5, founding_no: 12, founding_left: 38, founding_thb: 100, has_reel: true, prizes: 0 };
const no = () => undefined;
createRoot(document.getElementById('root')!).render(
  <div className="v8-app-root" style={{ position: 'relative', width: '100vw', minHeight: '100vh' }}>
    <MeView L={L} Lf={Lf as never} lang={lang} p={p} rank={null} posters={{}} savedCount={0} savedImgs={[]} unread={false} verifyState="verified" onTop10={no}
      onList={no} onSettings={no} onActivity={no} onEdit={no} onShare={no} onCode={no} onSaved={no} onRewards={no} onReel={no} onPost={no} onVerify={no}
      kx={kx as never} weekRank={5} weekPrize={400} invites={{ friends: 3, rings: 30 }} reelsSlot={<div />} onHelp={no} onReplay={no} />
  </div>,
);
