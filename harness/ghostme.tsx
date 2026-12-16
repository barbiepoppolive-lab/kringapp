/**
 * Ghost-mode leaderboard preview (4 Dec bugfix, test site only). The REAL Me v2 screen for a ghost account (#117 via kringapp.com/ghost):
 * ghost accounts are never on the board, so this week's board has no row for them (week.me = null), exactly as the live server answers.
 * Tap the board line → the REAL leaderboard (RankingPage) opens, fed by a read-only copy of this week's public board (ghost_fixture.json).
 *   ?bug=1  shows the line as it was before the fix (it led to "Post a Reel", which ghost mode refuses)
 */
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { installFixture } from './fixtureFetch';
import '../src/v8/fonts-v8.css';
import '../src/v8/v8.css';
import { loadV5Lang, V5_L, KX_L } from '../src/v8/v5Strings';
import type { V5Profile } from '../src/v8/v5Live';

await installFixture('./ghost_fixture.json');
await loadV5Lang('en');
const { MeV2 } = await import('../src/v8/MeV2');
const { RankingPage } = await import('../src/v8/V5KxRanking');
const bug = new URLSearchParams(location.search).get('bug') === '1';
const L = (s: string) => V5_L.en?.[s] || KX_L.en?.[s] || s;
const Lf = (s: string, ...a: string[]) => a.reduce((x, v, i) => x.replace(`{${i}}`, v), L(s));
const p = { user_id: 'ghost-117', first_name: 'Kring', photo: null, langs: ['EN'], bio: '', area: 'Bangkok', who: 'local', verified: true, ig_handle: null, interests: [],
  member_no: '00117', online: true, here: false, mine: true, level: null, followers: 0, following: 0, likes: 0, gifts: 0, i_follow: false, follows_me: false, reels: [] } as unknown as V5Profile;
const no = () => undefined;

function App() {
  const [sheet, setSheet] = useState<'ranking' | null>(null);
  const [toast, setToast] = useState('');
  return (
    <div className="v8-app-root" style={{ position: 'relative', width: '100vw', minHeight: '100vh' }}>
      <MeV2 lang="en" L={L} p={p} kx={null} week={null} tasks={null} reelsSlot={null} ghost={!bug}
        onPost={() => setToast('Ghost mode is on, so this account can’t post Reels. Turn ghost mode off, or post from a normal account.')}
        onRanking={() => setSheet('ranking')} onTasks={no} onEdit={no} onShare={no} onCode={no} onSettings={no} onActivity={no} onHelp={no}
        onTraveller={no} onFriends={no} onSaved={no} />
      {toast ? <div id="ghToast" role="status" style={{ position: 'fixed', left: 16, right: 16, bottom: 24, padding: '12px 14px', borderRadius: 14, background: '#2a2638', color: '#fff7ec', font: '600 14px system-ui', zIndex: 50 }} onClick={() => setToast('')}>{toast}</div> : null}
      {sheet === 'ranking' ? (
        <RankingPage L={L} Lf={Lf as never} lang="en" myArea="Bangkok" myPhoto={null} myName="Kring" myId="ghost-117"
          onBack={() => setSheet(null)} onPerson={no} onPost={no} onShare={no} />
      ) : null}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
