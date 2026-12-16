/**
 * 15 Dec QA harness (dev only, never built into dist): the This or That hero exactly as Ask BKK mounts it (rv7 skin, sub-tab "This or That"),
 * with the kr8_* answers served by Playwright route interception (scripts/wall15-shots.cjs). ?item=wallet shows the Me wallet top card.
 */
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
import { createRoot } from 'react-dom/client';
import { setD2ForTest } from '../src/v8/d2Switch';
import { setRv7ForTest } from '../src/v8/revamp7';
import { ThisOrThatCard } from '../src/v8/V5Tasks';
import { V7TotRule } from '../src/v8/V7TotRule';
import { RewardsPage } from '../src/v8/V5KxRewards';
import { RINGS } from '../src/v8/rewardsConfig';
import { loadV5Lang, V5_L, KX_L } from '../src/v8/v5Strings';

const q = new URLSearchParams(location.search);
const lang = q.get('lang') || 'en';
document.documentElement.classList.add('rv7');
setD2ForTest(true);
setRv7ForTest(true);
const bg = { background: "#0B0A12 url('/src/v8/art/b9/me-sky.webp') center top/cover", minHeight: '100vh' };
await loadV5Lang(lang);
const L = (en: string) => ((V5_L[lang] && V5_L[lang][en]) || (KX_L[lang] && KX_L[lang][en]) || en);
const Lf = (en: string, ...a: string[]) => a.reduce((x, v, i) => x.replace(`{${i}}`, v), L(en));
const no = () => undefined;
const rewards = { week: 1240, rank: 6, lifetime: 1500, level: 1, gap: null, ends_at: new Date(Date.now() + 864e5).toISOString(), member_no: 16, founding_no: null, founding_left: 0, floor: 25,
  rules: { ...RINGS }, ladder: [], streak: 3, checked_in_today: true, prizes: [], claims: [] };
function App() {
  if (q.get('item') === 'wallet') return <div className="v8-app-root" style={bg}><RewardsPage L={L} Lf={Lf as never} lang={lang} data={rewards as never} onBack={no} onClaim={no} onCode={no} onHistory={no} onRanking={no} onMath={no} /></div>;
  return (
    <div className="v8-app-root" style={bg}>
      <div className="at-list" style={{ paddingTop: 0, width: '100%' }}>
        <ThisOrThatCard lang={lang} inline />
        <V7TotRule lang={lang} />
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
