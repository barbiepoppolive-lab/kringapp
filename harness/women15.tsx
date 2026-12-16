import '../src/v8/fonts-v8.css';
import '../src/v8/v8.css';
import '../src/v8/kx.css';
import '../src/v8/rv2.css';
import '../src/v8/rv4.css';
import '../src/v8/glass.css';   // 20 Nov: light glass on every sheet; last so it wins
import '../src/v8/appFix4dec.css';   // 4 Dec: signed-in visual audit fixes (after glass so they win)
import '../src/v8/waves/qaFix.css';   // 8 Dec QA fixes (tap targets, spacing)
import '../src/v8/qaFix5dec.css';   // 5 Dec: overnight iPhone QA fixes (last so they win)
import '../src/v8/revamp7.css';   // revamp 7 Dec: the new skin, scoped under html.rv7 (the revamp_7dec switch); after everything so it wins
import '../src/v8/balanced9.css';   // 9 Dec balanced preview: Saturday's brighter look on the new layout (after revamp7.css)
import '../src/v8/lbfix9.css';
import '../src/v8/calm9.css';   // 9 Dec calm: removes coloured glows (last so it wins)
import '../src/v8/polish9.css';   // 9 Dec polish: slimmer Me alerts, small orb halo, small Answer buttons
/**
 * 15 Dec QA harness (NOT committed, NOT built into dist): the women-growth pieces exactly as the app mounts them, for founder screenshots.
 *   ?item=me     the Me next-step card (first Reel) + the no-face idea chips (KringAppV8 nextSlot)
 *   ?item=sheet  the first-Reel sheet (ReelNudgeSheet) under daily rules v2
 *   ?item=year   the "My Kring 2026" row + its card (YearRecapLine, numbers from a local stand-in for kr8_my_year)
 */
import { createRoot } from 'react-dom/client';
import { setD2ForTest } from '../src/v8/d2Switch';
import { NextStepCard } from '../src/v8/V5NextStep';
import { FirstIdeas } from '../src/v8/firstIdeas';
import { ReelNudgeSheet } from '../src/v8/V5ReelNudge';
import { YearRecapLine } from '../src/v8/yearRecap';
import { loadV5Lang, V5_L, KX_L } from '../src/v8/v5Strings';

const q = new URLSearchParams(location.search);
const item = q.get('item') || 'me';
const lang = 'en';
document.documentElement.classList.add('rv7');
setD2ForTest(true);
await loadV5Lang('en');
const L = (s: string) => V5_L.en?.[s] || KX_L.en?.[s] || s;
const Lf = (s: string, ...a: string[]) => a.reduce((x, v, i) => x.replace(`{${i}}`, v), L(s));
const no = () => undefined;
const bg = { background: "#0B0A12 url('/src/v8/art/b9/me-sky.webp') center top/cover", minHeight: '100vh' };
function App() {
  if (item === 'sheet') return <div className="v8-app-root" style={bg}><ReelNudgeSheet backdrop poster="/media/places/chatuchak-weekend-market.jpg" lang={lang} L={L} rules={{}} onPost={no} onLater={no} onIdea={no} /></div>;
  if (item === 'year') return <div className="v8-app-root" style={{ ...bg, padding: '80px 16px' }}><div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}><div><YearRecapLine lang={lang} name="Ploy" onShare={no} now={new Date('2026-12-15T05:00:00Z')} load={async () => ({ year: 2026, reels: 7, rings: 312, friends: 2 })} /></div></div></div>;
  return <div className="v8-app-root" style={{ ...bg, padding: '90px 0 0' }}><div className="nx-cardwrap"><NextStepCard step={{ kind: 'reel', dismissible: true }} variant="card" lang={lang} L={L} Lf={Lf} onGo={no} onHide={no} /><FirstIdeas lang={lang} onPick={no} /></div></div>;
}
createRoot(document.getElementById('root')!).render(<App />);
