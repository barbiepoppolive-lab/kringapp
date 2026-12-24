import { createRoot } from 'react-dom/client';
import { RateStrip } from '../src/v8/RateStrip';
import { rateMoment } from '../src/v8/playApp';
import '../src/index.css';
const lang = new URLSearchParams(location.search).get('lang') || 'th';
localStorage.removeItem('kr8_rate');
function App() {
  return (<div className="v8-app-root" style={{ minHeight: '100vh', background: '#07060d', position: 'relative', color: '#fff', fontFamily: 'system-ui' }}>
    <div style={{ padding: 24, opacity: .55 }}>{lang === 'th' ? 'ฟีด' : 'Feed'}</div>
    <RateStrip lang={lang} blocked={false} enabled />
  </div>);
}
createRoot(document.getElementById('root')!).render(<App />);
setTimeout(() => rateMoment('claim'), 200);
