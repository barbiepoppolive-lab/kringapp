/**
 * Round 7 (founder): the Soi lucky-colour card gets a little more depth. Pure helpers (tested): lucky number of the day, lucky Bangkok
 * spot of the day (a real place photo the app already ships, tap opens Maps), time to the next card, and the 9:16 story picture.
 */
export interface LuckySpot { id: string; photo: string; en: string; th: string; maps: string }
/** places from the app's own place library (public/media/places), the same photos Treasure and People use */
export const LUCKY_SPOTS: LuckySpot[] = [
  { id: 'lhong-1919', photo: 'media/places/lhong-1919.jpg', en: 'Lhong 1919', th: 'ล้ง 1919', maps: 'Lhong 1919 Bangkok' },
  { id: 'jim-thompson-house', photo: 'media/places/jim-thompson-house.jpg', en: 'Jim Thompson House', th: 'บ้านจิม ทอมป์สัน', maps: 'Jim Thompson House Bangkok' },
  { id: 'benjakitti-forest-park', photo: 'media/places/benjakitti-forest-park.jpg', en: 'Benjakitti Forest Park', th: 'สวนป่าเบญจกิติ', maps: 'Benjakitti Forest Park' },
  { id: 'talat-phlu', photo: 'media/places/talat-phlu.jpg', en: 'Talat Phlu', th: 'ตลาดพลู', maps: 'Talat Phlu Bangkok' },
  { id: 'phra-athit-road', photo: 'media/places/phra-athit-road.jpg', en: 'Phra Athit Road', th: 'ถนนพระอาทิตย์', maps: 'Phra Athit Road Bangkok' },
  { id: 'one-bangkok', photo: 'media/places/one-bangkok.jpg', en: 'One Bangkok', th: 'วัน แบงค็อก', maps: 'One Bangkok' },
  { id: 'rama-viii-bridge', photo: 'media/places/rama-viii-bridge.jpg', en: 'Rama VIII Bridge park', th: 'สวนสะพานพระราม 8', maps: 'Rama VIII Bridge park Bangkok' },
  { id: 'ekkamai', photo: 'media/places/ekkamai.jpg', en: 'Ekkamai', th: 'เอกมัย', maps: 'Ekkamai Bangkok' },
  { id: 'chatuchak-park', photo: 'media/places/chatuchak-park.jpg', en: 'Chatuchak Park', th: 'สวนจตุจักร', maps: 'Chatuchak Park Bangkok' },
  { id: 'charoen-krung', photo: 'media/places/charoen-krung.jpg', en: 'Charoen Krung', th: 'เจริญกรุง', maps: 'Charoen Krung Road Bangkok' },
  { id: 'river-city-bangkok', photo: 'media/places/river-city-bangkok.jpg', en: 'River City Bangkok', th: 'ริเวอร์ซิตี้ แบงค็อก', maps: 'River City Bangkok' },
  { id: 'santichaiprakan-park', photo: 'media/places/santichaiprakan-park.jpg', en: 'Santichaiprakan Park', th: 'สวนสันติชัยปราการ', maps: 'Santichaiprakan Park' },
];
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** 1..99, the same all day for one member (everyone gets their own) */
export const luckyNumber = (day: string, uid: string | null | undefined): number => (hash(`${day}|n|${uid || 'guest'}`) % 99) + 1;
/** one spot a day for everyone (so members can meet there) */
export const luckySpot = (day: string): LuckySpot => LUCKY_SPOTS[hash(`${day}|spot`) % LUCKY_SPOTS.length];
export const mapsUrl = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
/** hours and minutes to the next Bangkok midnight (UTC+7, no DST) */
export function toNextCard(now = Date.now()): [number, number] {
  const bkk = now + 7 * 3600e3; const next = Math.floor(bkk / 864e5 + 1) * 864e5;
  const mins = Math.max(0, Math.ceil((next - bkk) / 6e4));
  return [Math.floor(mins / 60), mins % 60];
}
/** up to 5 distinct members who posted in today's thread (their face = social proof under the card) */
export function todaysFaces<T extends { author: { id: string; photo: string | null; visitor: boolean }; day: string }>(items: T[] | null | undefined, day: string): { id: string; photo: string }[] {
  const out: { id: string; photo: string }[] = []; const seen = new Set<string>();
  for (const it of items || []) {
    if (it.day !== day || it.author.visitor || !it.author.photo || seen.has(it.author.id)) continue;
    seen.add(it.author.id); out.push({ id: it.author.id, photo: it.author.photo });
    if (out.length === 5) break;
  }
  return out;
}

/** the 9:16 story picture (1080×1920): dark Bangkok night, blue→pink card, swatch, colour, fortune, rings, kringapp.com */
export async function luckStory(o: { day: string; colour: string; hex: string; fortune: string; label: string; boost: string; brand: string; link: string }): Promise<Blob | null> {
  try {
    const W = 1080, H = 1920; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); if (!g) return null;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b0c18'); bg.addColorStop(1, '#170d22'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const x = 90, y = 360, w = W - 180, h = 1140, r = 64;
    const cg = g.createLinearGradient(x, y, x + w, y + h); cg.addColorStop(0, '#1b1c4a'); cg.addColorStop(.55, '#4b3fc4'); cg.addColorStop(1, '#c2479b');
    g.fillStyle = cg; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
    const F = 'Inter, "Noto Sans Thai", "Noto Sans", system-ui, sans-serif';
    g.fillStyle = 'rgba(255,255,255,.78)'; g.font = `700 44px ${F}`; g.textBaseline = 'top';
    g.fillText(o.day, x + 80, y + 80); g.textAlign = 'right'; g.fillText(o.label, x + w - 80, y + 80); g.textAlign = 'left';
    g.fillStyle = o.hex; g.beginPath(); g.arc(x + 160, y + 300, 90, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = `800 150px ${F}`; g.fillText(o.colour, x + 80, y + 440);
    g.font = `500 52px ${F}`; const words = o.fortune.split(/(\s+)/); let line = ''; let ly = y + 660;
    for (const wd of (o.fortune.includes(' ') ? words : [...o.fortune])) { const t = line + wd; if (g.measureText(t).width > w - 160 && line) { g.fillText(line.trim(), x + 80, ly); ly += 72; line = wd; } else line = t; }
    if (line.trim()) g.fillText(line.trim(), x + 80, ly);
    // rings + boost pill
    g.fillStyle = 'rgba(10,11,20,.55)'; g.beginPath(); g.roundRect(x + 80, y + h - 190, 260, 110, 55); g.fill();
    g.lineWidth = 12; g.strokeStyle = '#8f8eff'; g.beginPath(); g.arc(x + 150, y + h - 135, 28, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ff7ac0'; g.beginPath(); g.arc(x + 190, y + h - 135, 28, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ff9fd0'; g.font = `800 56px ${F}`; g.textBaseline = 'middle'; g.fillText(o.boost, x + 236, y + h - 135);
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `800 64px ${F}`; g.textBaseline = 'alphabetic'; g.fillText(o.brand, W / 2, 1660);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `600 42px ${F}`; g.fillText(o.link.replace(/^https?:\/\//, '').replace(/[?#].*$/, ''), W / 2, 1730);
    return await new Promise<Blob | null>((res) => c.toBlob((b) => res(b), 'image/png'));
  } catch { return null; }
}

/** round 9: the 9:16 "I won ฿X on Kring" story (1080×1920), same look as the lucky card; never member counts */
export async function winStory(o: { title: string; sub: string; amount: string; brand: string; link: string }): Promise<Blob | null> {
  try {
    const W = 1080, H = 1920; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); if (!g) return null;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b0c18'); bg.addColorStop(1, '#170d22'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const x = 90, y = 420, w = W - 180, h = 1000;
    const cg = g.createLinearGradient(x, y, x + w, y + h); cg.addColorStop(0, '#1b1c4a'); cg.addColorStop(.55, '#4b3fc4'); cg.addColorStop(1, '#c2479b');
    g.fillStyle = cg; g.beginPath(); g.roundRect(x, y, w, h, 64); g.fill();
    const F = 'Inter, "Noto Sans Thai", "Noto Sans", system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.lineWidth = 16; g.strokeStyle = '#8f8eff'; g.beginPath(); g.arc(W / 2 - 46, y + 190, 62, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ff7ac0'; g.beginPath(); g.arc(W / 2 + 46, y + 190, 62, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff'; g.font = `800 210px ${F}`; g.fillText(o.amount, W / 2, y + 560);
    g.font = `800 64px ${F}`; g.fillText(o.title, W / 2, y + 700);
    if (o.sub) { g.fillStyle = 'rgba(255,255,255,.82)'; g.font = `600 48px ${F}`; g.fillText(o.sub, W / 2, y + 790); }
    g.fillStyle = '#fff'; g.font = `800 64px ${F}`; g.fillText(o.brand, W / 2, 1660);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `600 42px ${F}`; g.fillText(o.link.replace(/^https?:\/\//, '').replace(/[?#].*$/, ''), W / 2, 1730);
    return await new Promise<Blob | null>((res) => c.toBlob((b) => res(b), 'image/png'));
  } catch { return null; }
}

/**
 * Once-a-day rule (founder 8 Dec): the goal is picked ONE time per Bangkok day. Today's goal is this phone's pick, else the one the server holds,
 * else, when the server already has today's draw but no goal (another device / cleared storage / server without m330), the Luck goal.
 * null = nothing picked yet today, so the five chips may show. Once non-null the card is locked: no chips, no change, no second dye.
 */
export const GOAL_KEYS = ['money', 'love', 'work', 'luck', 'charm'] as const;
export function lockedGoal(local: string | null | undefined, server: string | null | undefined, flipped: boolean): (typeof GOAL_KEYS)[number] | null {
  const ok = (g: string | null | undefined) => (GOAL_KEYS as readonly string[]).includes(g || '');
  if (ok(local)) return local as (typeof GOAL_KEYS)[number];
  if (ok(server)) return server as (typeof GOAL_KEYS)[number];
  return flipped ? 'luck' : null;
}
