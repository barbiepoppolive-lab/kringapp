/** LOCAL-ONLY screenshot harness (women-growth 15 Dec): the Me "next step" card with the first-Reel ideas, the first-Reel sheet,
 *  and the My Kring 2026 sheet. ?view=me|sheet|year &lang=en|th. Data is stubbed; nothing talks to the database. */
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/design/fonts.css';
import '../src/v8/KringAppV8';
import { loadV5Lang } from '../src/v8/v5Strings';
const q = new URLSearchParams(location.search);
const lang = q.get('lang') || 'en';
const view = q.get('view') || 'me';
document.documentElement.classList.add('rv7');
await loadV5Lang(lang);
const { NextStepCard } = await import('../src/v8/V5NextStep');
const { FirstIdeas } = await import('../src/v8/firstIdeas');
const { ReelNudgeSheet } = await import('../src/v8/V5ReelNudge');
const { YearRecapLine } = await import('../src/v8/yearRecap');
const L = (s: string) => s;
const Lf = (s: string, ...a: string[]) => a.reduce((x, v, i) => x.replace(`{${i}}`, v), s);
function Year() {
  useEffect(() => { const t = setTimeout(() => document.getElementById('meYear')?.click(), 300); return () => clearTimeout(t); }, []);
  return <YearRecapLine lang={lang} name="Ploy" now={new Date('2026-12-20T05:00:00Z')} onShare={() => undefined} load={async () => ({ year: 2026, reels: 7, rings: 312, friends: 2 })} />;
}
function App() {
  return <div className="v8-app-root" style={{ position: 'relative', width: '100vw', minHeight: '100vh', padding: view === 'me' ? '24px 16px' : 0, boxSizing: 'border-box', color: '#fff' }}>
    {view === 'me' ? <div className="nx-cardwrap"><NextStepCard step={{ kind: 'reel', dismissible: true }} variant="card" lang={lang} L={L} Lf={Lf} onGo={() => undefined} onHide={() => undefined} /><FirstIdeas lang={lang} onPick={() => undefined} /></div> : null}
    {view === 'sheet' ? <ReelNudgeSheet poster="/media/demo/bangpu.jpg" onPost={() => undefined} onLater={() => undefined} lang={lang} L={L} rules={{}} onIdea={() => undefined} backdrop /> : null}
    {view === 'year' ? <div style={{ padding: '24px 16px' }}><Year /></div> : null}
  </div>;
}
createRoot(document.getElementById('root')!).render(<App />);
