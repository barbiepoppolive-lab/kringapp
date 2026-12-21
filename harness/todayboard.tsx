/** Today board harness (21 Dec): the real TodayCard with 21 Dec's real Siam picks (read from kr8_today_picks). ?lang=th for Thai. Never deployed. */
import { createRoot } from 'react-dom/client';
import '../src/design/fonts.css';
import '../src/v8/fonts-v8.css';
import '../src/v8/v8.css';
import '../src/v8/rv2.css';
import '../src/v8/rv4.css';
import '../src/v8/glass.css';
import '../src/v8/revamp7.css';
import '../src/v8/balanced9.css';
import '../src/v8/calm9.css';
import '../src/v8/polish9.css';
import '../src/v8/peopleStories.css';
import { TodayCard } from '../src/v8/PlanToday';
import type { TodayList, TodayPick } from '../src/v8/planTodayLogic';
const th = new URLSearchParams(location.search).get('lang') === 'th';
document.documentElement.lang = th ? 'th' : 'en';
const P = (id: string, title_en: string, title_th: string, venue_en: string, venue_th: string, time_en: string, time_th: string, price_en: string | null, price_th: string | null,
  tip_by: 'kaew' | 'mango', tip_en: string, tip_th: string): TodayPick => ({ id, area: 'siam', title_en, title_th, venue_en, venue_th, lat: null, lng: null,
  maps_url: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(venue_en + ' Bangkok')}`, start_time: null, end_time: null, time_en, time_th, price_en, price_th,
  tip_by, tip_en, tip_th, photo_path: '/assets/hoods/siam.webp', plan: null });
const data: TodayList = { day: '2026-12-21', area: 'siam', plans: null, picks: [
  P('feb50a85', 'centralwOrld free countdown gigs', 'คอนเสิร์ตฟรีเคาต์ดาวน์ เซ็นทรัลเวิลด์', 'centralwOrld', 'เซ็นทรัลเวิลด์', 'Nightly Dec 21–30', 'ทุกคืน 21–30 ธ.ค.', 'Free', 'ฟรี', 'mango',
    'Night one of free gigs until Dec 30. Check who is on before you go.', 'คืนแรกของคอนฯ ฟรีถึง 30 ธ.ค. เช็กไลน์อัปก่อนไปครับ'),
  P('aee7f21c', 'The Magical Troop at Paragon', 'The Magical Troop สยามพารากอน', 'Siam Paragon, M–5F', 'สยามพารากอน ชั้น M–5', 'Dec 21–31', '21–31 ธ.ค.', null, null, 'kaew',
    'Day one of performers across the mall. Every floor gets a show.', 'วันแรกของนักแสดงทั่วห้าง เดินชั้นไหนก็เจอค่ะ'),
  P('01076fec', 'Onederous Christmas Market', 'Onederous Christmas Market', 'One Bangkok Park', 'วัน แบงค็อก พาร์ค', 'Until Dec 25', 'ถึง 25 ธ.ค.', null, null, 'kaew',
    'Christmas market in the park. Go in the cool evening.', 'ตลาดคริสต์มาสในสวน ไปตอนเย็นอากาศดีกว่าค่ะ'),
] };
const noop = () => undefined;
createRoot(document.getElementById('root')!).render(
  <div className="v8-app-root" style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#0B0A12' }}>
    <TodayCard th={th} data={data} onClose={noop} onMakePlan={noop} onOpenGroup={noop} needFace={() => false} openVerify={noop} onChanged={noop} toast={noop} />
  </div>,
);
