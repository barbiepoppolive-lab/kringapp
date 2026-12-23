/**
 * Luck shop (23 Dec): the approved flow, drawn inside a shadow root so no app style can touch it and none of it leaks out.
 * One tap (Love / Money / Work) → Kaew thinks and picks with her beak while Mango comments → the reading plays by itself.
 * Only text the deck holds is written, always with textContent. Motion is transform + opacity; reduced motion shows the finished states.
 */
import css from './luckShop.css?inline';
import shop from './art/luck/shop.webp';
import kCurious from './art/luck/k_curious.webp';
import kHope from './art/luck/k_hope.webp';
import kJoy from './art/luck/k_joy.webp';
import kNeutral from './art/luck/k_neutral.webp';
import kTalk from './art/luck/k_talk.webp';
import mLook from './art/luck/m_look.webp';
import mShrug from './art/luck/m_shrug.webp';
import mSide from './art/luck/m_side.webp';
import { dayNo, hourText, lineOf, readingOf, sealOpen, TOPICS, truth, type Deck, type Pair, type Rec, type Topic } from './luckPick';

const T = {
  luck: ['Luck', 'ดูดวง'], back: ['Back to the street', 'กลับไปที่ซอย'], love: ['Love', 'ความรัก'], money: ['Money', 'การเงิน'], work: ['Work', 'การงาน'],
  ask: ['What is today’s luck for?', 'วันนี้ดูดวงเรื่องอะไรดี'], ask2: ['A new day. What is today’s luck for?', 'วันใหม่แล้ว\nวันนี้ดูเรื่องอะไรดี'],
  say: ['Pick one. I already know.', 'เลือกมาเลย แก้วรู้อยู่แล้ว'], say2: ['Yesterday is in your record. Pick.', 'ของเมื่อวานจดไว้แล้ว เลือกเลย'],
  pick_love: ['Kaew picks one for love.', 'แก้วเลือกให้\nเรื่องความรัก'], pick_money: ['Kaew picks one for money.', 'แก้วเลือกให้\nเรื่องการเงิน'], pick_work: ['Kaew picks one for work.', 'แก้วเลือกให้\nเรื่องการงาน'],
  others: ['The other two stay closed.', 'อีกสองใบขอปิดไว้'], sys: ['28 cards · ', 'ไพ่ 28 ใบ · '], sysI: ['inspired by Thai temple fortune sticks', 'ได้แรงบันดาลใจจากเซียมซี'],
  of: ['of 28', 'จาก 28'], for_love: ['for love', 'ความรัก'], for_money: ['for money', 'การเงิน'], for_work: ['for work', 'การงาน'],
  m_love: ['Love today', 'ความรักวันนี้'], m_money: ['Money today', 'การเงินวันนี้'], m_work: ['Work today', 'การงานวันนี้'],
  do: ['Do', 'ควรทำ'], av: ['Avoid', 'เลี่ยง'], colour: ['Colour', 'สีมงคล'], number: ['Number', 'เลขนำโชค'], hour: ['Hour', 'เวลามงคล'],
  sealed: ['Mango wrote a warning on the back. Opens at 6 pm.', 'คำเตือนจากแมงโก้ เปิดได้ตอน 18:00'], opened: ['Mango’s warning, opened at 6 pm', 'คำเตือนจากแมงโก้ เปิดแล้วตอน 18:00'],
  kaew: ['Kaew', 'แก้ว'], mango: ['Mango', 'แมงโก้'],
  end_love: ['See who is around tonight', 'ดูว่าคืนนี้มีใครอยู่บ้าง'], end_money: ['Today’s deals', 'ดีลวันนี้'], end_work: ['Save my card', 'เก็บไพ่ใบนี้ไว้'],
  post: ['Post my card to Thread', 'โพสต์ไพ่ลง Thread'], posted: ['Posted to Thread', 'โพสต์แล้ว'], share: ['Share this card as a picture', 'แชร์ไพ่เป็นรูป'],
  todayMid: ['Today’s card. A new one at midnight.', 'ไพ่ของวันนี้ ใบใหม่มาตอนเที่ยงคืน'], today8: ['Today’s card. A new one at 8 pm.', 'ไพ่ของวันนี้ ใบใหม่มาตอน 20:00'],
  why: ['Why this card', 'ทำไมถึงได้ใบนี้'], w1: ['Tradition', 'ความเชื่อ'], w2: ['Your day', 'สีประจำวัน'], w3: ['Your week', 'สัปดาห์นี้'],
  w1i: ['Inspired by temple fortune sticks', 'ได้แรงบันดาลใจจากเซียมซี'],
  q: ['Did yesterday’s come true?', 'ของเมื่อวานตรงไหม'], yes: ['Yes', 'ตรง'], no: ['Not yet', 'ยัง'],
  flag: ['Wording feels off?', 'ภาษาแปลก ๆ ใช่ไหม บอกเราได้'], flagged: ['Thank you. We will fix it.', 'ขอบคุณ เดี๋ยวเราแก้ให้'],
} satisfies Record<string, Pair>;
type K = keyof typeof T;

const COL: Record<string, string> = { red: '#E5484D', yellow: '#F2C230', pink: '#FF4FA3', green: '#1FBF6B', orange: '#F28B30', 'light blue': '#5AA9FF', purple: '#8B5CF6' };
const RG = '<svg class="rg" viewBox="0 0 34 22" aria-hidden="true"><circle cx="11" cy="11" r="8"/><circle cx="23" cy="11" r="8"/></svg>';
const SHIRT = 'M40 4 Q60 22 80 4 L112 22 L100 48 L86 42 L86 106 L34 106 L34 42 L20 48 L8 22 Z';
const HTML = `<div class="host"><div class="fitb"><main class="phone"><div class="stage">
<div class="shop"><div class="shop-ph"></div><div class="shop-grade"></div></div>
<div class="ui"><div class="scroll" id="scroll">
<h1 class="ask" id="askT"></h1><p class="deckt" data-t="others"></p><p class="sys"><span data-t="sys"></span><i data-t="sysI"></i></p>
<div class="verd"><b data-t="q"></b><button type="button" id="vYes" data-t="yes"></button><button type="button" id="vNo" data-t="no"></button><small class="recchip" id="rec"></small></div>
<div class="below"><p class="today" id="todayT"></p>
<p class="chip"><b data-t="do"></b><span id="aDo"></span></p><p class="chip av"><b data-t="av"></b><span id="aAv"></span></p>
<div class="lucky"><span class="lk"><small data-t="colour"></small><span class="lv"><span class="shirt"><svg viewBox="0 0 120 110"><path class="sk" d="${SHIRT}"/></svg><span class="fill"><svg viewBox="0 0 120 110"><path d="${SHIRT}"/></svg></span></span><b id="lCol"></b></span></span>
<span class="lk"><small data-t="number"></small><span class="lv"><b class="big" id="lNum"></b></span></span>
<span class="lk"><small data-t="hour"></small><span class="lv"><svg class="clk" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg><b id="lHr"></b></span></span></div>
<div class="bseal" id="seal"><span class="wax"><i></i><i></i></span><span class="bt"><span class="opened" id="sealO" data-t="opened"></span><span id="sealT"></span><small class="mline"><b data-t="mango"></b><span id="sayM"></span></small></span><img class="mg" src="${mLook}" alt=""></div>
<button type="button" class="endb" id="endB"></button><button type="button" class="tlink" id="postT"></button>
<details class="whyd" id="why"><summary data-t="why"></summary><div class="wt"><button type="button" class="on" data-w="1" data-t="w1"></button><button type="button" data-w="2" data-t="w2"></button><button type="button" data-w="3" data-t="w3"></button></div><p class="wl" id="wl"></p></details>
<button type="button" class="flag" id="flag"></button></div>
<div class="tiles" id="tiles">${TOPICS.map((k, i) => `<button type="button" class="tile" data-k="${k}" style="--x:${[-45, 40, 125][i]}px"><i class="foil"></i><span data-t="${k}"></span>${RG}</button>`).join('')}</div>
<div class="cardwrap"><div class="card" id="card"><div class="face back"><i class="foil"></i>${RG}</div><div class="face front"><i class="foil"></i>
<div class="ctop"><b id="cNo"></b><small data-t="of"></small><span id="cFor"></span></div>
<button type="button" class="shr" id="shr"><svg viewBox="0 0 24 24"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg></button>
<h3 id="cName"></h3><div class="meter"><b id="mLab"></b><span class="md" id="mDots"><i></i><i></i><i></i><i></i><i></i></span><em id="mNote"></em></div>
<div class="pg pred" id="pred" aria-live="polite"><p></p><p></p><p></p></div><i class="sweep"></i></div></div></div>
<svg class="lines" viewBox="0 0 390 844"><line class="l0" x1="62" y1="578" x2="118" y2="566"/><line class="lk" x1="62" y1="582" x2="118" y2="640"/></svg>
<div class="bird kaew" id="kaew"><span class="kb"><img class="p pc" src="${kCurious}" alt=""><img class="p pj" src="${kJoy}" alt=""><img class="p pn" src="${kNeutral}" alt=""><img class="p ph" src="${kHope}" alt=""><img class="p pt" src="${kTalk}" alt=""><i class="lid a"></i><i class="lid b"></i></span></div>
<div class="bird mango2" id="mango2"><img class="p pc" src="${mLook}" alt=""><img class="p ps" src="${mSide}" alt=""><img class="p pr" src="${mShrug}" alt=""></div>
<svg class="lines mtail" viewBox="0 0 390 844"><line x1="236" y1="452" x2="270" y2="462"/></svg><p class="mbub" id="mbub"></p>
<span class="dots3" aria-hidden="true"><i></i><i></i><i></i></span>
<p class="say s0"><small data-t="kaew"></small><span id="say0"></span></p><p class="say sk"><small data-t="kaew"></small><span id="sayK"></span></p>
</div></div></div>
<header class="hd"><button type="button" class="bk" id="back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><span data-t="luck"></span></header>
</main></div></div>`;

export interface StageData {
  deck: Deck; uid: string; day: string; th: boolean; topic: Topic | null;   // topic = already picked today
  verdict: boolean;         // ask "Did yesterday's come true?" (yesterday had a card and no answer yet)
  rec: Rec; midnight: boolean; posted: boolean; boost: number | null; rules: [string, string]; still: boolean;
}
export interface StageHooks {
  /** the member tapped a topic; false = not allowed now (face check, offline) and the three cards stay */
  onPick: (k: Topic) => Promise<boolean>;
  onClose: () => void; onEnd: (k: Topic) => void; onPost: () => void; onShare: () => void; onTrue: (y: 0 | 1) => Rec; onFlag: (code: string) => void;
}

export class LuckStageShop {
  private $: <E extends HTMLElement = HTMLElement>(id: string) => E;
  private phone: HTMLElement; private host: HTMLElement; private tiles: HTMLElement[]; private timers: number[] = [];
  private ro: ResizeObserver | null = null; private topic: Topic; private busy = false; private wk = '1'; private dead = false;
  state: 'ask' | 'pick' | 'read' = 'ask';
  constructor(private root: ShadowRoot, private d: StageData, private h: StageHooks) {
    root.innerHTML = `<style>${css}</style>${HTML}`;
    this.$ = <E extends HTMLElement = HTMLElement>(id: string) => root.getElementById(id) as E;
    this.phone = root.querySelector('.phone') as HTMLElement; this.host = root.querySelector('.host') as HTMLElement;
    this.host.style.setProperty('--shop', `url("${shop}")`);
    this.tiles = [...root.querySelectorAll<HTMLElement>('.tile')]; this.topic = d.topic || 'love';
    this.wire(); this.fit();
    if (typeof ResizeObserver !== 'undefined') { this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(this.host); }
    void document.fonts?.ready?.then(() => { if (!this.dead) this.fitText(); });
    this.words();
    if (d.topic) this.read(true); else this.ask();
    if (d.still) this.host.classList.add('on'); else requestAnimationFrame(() => requestAnimationFrame(() => this.host.classList.add('on')));
  }
  destroy() { this.dead = true; this.clear(); this.ro?.disconnect(); this.root.innerHTML = ''; }
  /** new facts from the app (language, posted, boost, the day's record) */
  set(p: Partial<StageData>) {
    const lang = p.th !== undefined && p.th !== this.d.th; this.d = { ...this.d, ...p };
    this.words(); if (this.state !== 'ask') this.fill(); else this.askWords();
    if (lang) this.fitText();
  }
  private x(k: K): string { return T[k][this.d.th ? 1 : 0]; }
  private l(p: Pair): string { return p[this.d.th ? 1 : 0]; }
  private later(fn: () => void, ms: number) { this.timers.push(window.setTimeout(() => { if (!this.dead) fn(); }, ms)); }
  private clear() { this.timers.forEach((t) => window.clearTimeout(t)); this.timers = []; }
  private cls(list: string[]) { this.phone.className = `phone in ${list.join(' ')}${this.d.still ? ' still' : ''}`; this.wide(); }
  private add(...c: string[]) { this.phone.classList.add(...c); }
  private pose(el: HTMLElement, p: string) { if (p) el.setAttribute('data-p', p); else el.removeAttribute('data-p'); }
  private wideOn = false;
  private wide() { this.phone.classList.toggle('wide', this.wideOn); }

  private fit() {
    const b = this.host.getBoundingClientRect(); if (!b.width || !b.height) return;
    const s = Math.min(b.width / 390, b.height / 774, 1.35); const f = this.root.querySelector('.fitb') as HTMLElement;
    f.style.transform = `scale(${s})`; f.style.height = `${b.height / s}px`;
    this.wideOn = b.width / s > 392; this.wide(); this.fitText();
  }
  private fit1(el: HTMLElement, prop: string, max: number, min: number) { let s = 1; el.style.setProperty(prop, '1'); while (el.scrollHeight > max + 1 && s > min) { s -= 0.04; el.style.setProperty(prop, s.toFixed(2)); } }
  private fitText() {
    if (this.state === 'ask') return;
    const pg = this.$('pred'); this.fit1(pg, '--ps', pg.clientHeight, 0.56); this.fit1(this.$('cName'), '--hs', 62, 0.6);
    this.fit1(this.$('mbub'), '--ms', 96, 0.72); this.fit1(this.root.querySelector('.say.sk') as HTMLElement, '--ks', 40, 0.7);
  }
  private words() {
    this.phone.setAttribute('data-lang', this.d.th ? 'th' : 'en'); this.phone.setAttribute('lang', this.d.th ? 'th' : 'en');
    this.root.querySelectorAll<HTMLElement>('[data-t]').forEach((e) => { e.textContent = this.x(e.dataset.t as K); });
    this.$('back').setAttribute('aria-label', this.x('back')); this.$('shr').setAttribute('aria-label', this.x('share'));
    this.$('todayT').textContent = this.x(this.d.midnight ? 'todayMid' : 'today8');
    const f = this.$('flag'); f.hidden = !this.d.th; f.style.display = this.d.th ? '' : 'none'; f.textContent = this.x(f.dataset.on ? 'flagged' : 'flag'); this.recLine();
  }
  private recLine() { const [y, n] = truth(this.d.rec); this.$('rec').textContent = n < 2 ? '' : this.d.th ? `ตรง ${y} จาก ${n} ครั้งล่าสุด` : `${y} of your last ${n} came true`; }
  private askWords() { const v = this.phone.classList.contains('vd'); this.$('askT').textContent = this.x(v ? 'ask2' : 'ask'); this.$('say0').textContent = this.x(v ? 'say2' : 'say'); }
  private cur() { return readingOf(this.d.deck, this.d.uid, this.d.day, this.topic); }

  private fill() {
    const { d, topic: k } = this; const { card, r } = this.cur(); const w = d.deck.days[new Date(dayNo(d.day) * 864e5).getUTCDay()];
    this.$('cNo').textContent = String(card + 1); this.$('cName').textContent = this.l(d.deck.cards[card].t); this.$('cFor').textContent = this.x(`for_${k}`);
    this.$('mLab').textContent = this.x(`m_${k}`); this.$('mNote').textContent = this.l(r.tm);
    [...this.$('mDots').children].forEach((e, i) => { e.className = i < r.s ? 'on' : ''; }); [...this.$('pred').children].forEach((e, i) => { e.textContent = this.l(r.p[i]); });
    this.$('aDo').textContent = this.l(r.do); this.$('aAv').textContent = this.l(r.av); this.$('lNum').textContent = String(r.n); this.$('lHr').textContent = hourText(r.h, d.th);
    const c = d.th ? w[3].replace(/^สี/, '') : w[2]; this.$('lCol').textContent = c.charAt(0).toUpperCase() + c.slice(1); this.phone.style.setProperty('--green', COL[w[2]] || '#1FBF6B');
    this.$('sayK').textContent = this.l(lineOf(d.deck.kaew[k], d.uid, d.day, `${k}|kaew`)); this.$('mbub').textContent = this.l(lineOf(d.deck.mango[k], d.uid, d.day, `${k}|mango`));
    this.$('sayM').textContent = `“${this.l(lineOf(d.deck.ex, d.uid, d.day, `${k}|ex`))}”`;
    const open = sealOpen(d.day); this.phone.classList.toggle('broken', open); this.$('sealO').style.display = open ? '' : 'none'; this.$('sealT').textContent = open ? this.l(r.m) : this.x('sealed');
    this.$('endB').textContent = this.x(`end_${k}`);
    const p = this.$('postT'); p.classList.toggle('posted', d.posted); p.textContent = this.x(d.posted ? 'posted' : 'post');
    if (!d.posted && d.boost) { const s = document.createElement('span'); s.innerHTML = ` +${Number(d.boost)}${RG}`; s.style.whiteSpace = 'nowrap'; p.appendChild(s); }
    this.whyText(); this.fitText();
  }
  private whyText() {
    const { d } = this; const wl = this.$('wl'); wl.textContent = ''; const { card } = this.cur(); const w = d.deck.days[new Date(dayNo(d.day) * 864e5).getUTCDay()];
    if (this.wk === '1') { const i = document.createElement('i'); i.textContent = this.x('w1i'); const t = this.l(d.deck.cards[card].t); wl.append(i, d.th ? `ใบที่ ${card + 1} จาก 28 “${t}”` : `Card ${card + 1} of 28, “${t}”.`); return; }
    if (this.wk === '2') { wl.textContent = d.th ? `${w[1]} สีประจำวันตามความเชื่อไทยคือ${w[3]}` : `${w[0]}: ${w[2]} is the day’s colour in the Thai day-colour tradition.`; return; }
    const row = document.createElement('span'); row.className = 'wk7'; const n: Record<Topic, number> = { love: 0, money: 0, work: 0 };
    for (let i = 6; i >= 0; i--) {
      const day = new Date((dayNo(d.day) - i) * 864e5).toISOString().slice(0, 10); const g = i === 0 ? this.topic : d.rec[day]?.g; if (g) n[g]++;
      const u = document.createElement('u'); u.className = `${g === 'work' ? 'w' : g === 'money' ? 'm' : g ? '' : 'o'}${i === 0 ? ' t' : ''}`; row.append(u);
    }
    const parts = TOPICS.filter((k) => n[k]).map((k) => (d.th ? `${this.x(k)} ${n[k]}` : `${n[k]} ${this.x(k).toLowerCase()}`)).join(' · ');
    const rule = document.createElement('span'); rule.className = 'rule'; rule.textContent = d.rules.join(' · ');
    wl.append(row, `${d.th ? '7 วันล่าสุด: ' : 'Your last seven days: '}${parts}`, rule);
  }

  private ask() {
    this.clear(); this.state = 'ask'; this.busy = false; this.pose(this.$('kaew'), ''); this.pose(this.$('mango2'), '');
    this.tiles.forEach((t) => t.classList.remove('pick', 'rest', 'r2', 'lift', 'gz')); this.cls(this.d.verdict ? ['s2', 'vd'] : ['s2']); this.askWords(); this.$('scroll').scrollTop = 0;
  }
  private async tap(k: Topic) {
    if (this.busy || this.state !== 'ask') return;
    this.busy = true; this.topic = k; const ok = this.h.onPick(k).catch(() => false);
    if (this.d.still) { if (await ok) this.read(true); else this.ask(); return; }
    // she only starts thinking if the member may pick; a slow line shows her thinking a little longer, never a frozen screen
    const quick = await Promise.race([ok, new Promise<null>((r) => { window.setTimeout(() => r(null), 260); })]);
    if (this.dead) return; if (quick === false) { this.ask(); return; }
    this.think(); const t0 = Date.now(); if (!(await ok)) { if (!this.dead) this.ask(); return; }
    if (!this.dead) this.later(() => this.lift(), Math.max(0, 2500 - (Date.now() - t0)));
  }
  private think() {
    this.state = 'pick'; this.$('askT').textContent = this.x(`pick_${this.topic}`); this.fill(); this.cls(['s3', 'kp', 'think']);
    const gz = (i: number) => this.tiles.forEach((t, j) => t.classList.toggle('gz', j === i)); const K = this.$('kaew'), M = this.$('mango2');
    ([[330, 0], [870, 1], [1350, 2], [1890, -1]] as const).forEach(([ms, i]) => this.later(() => gz(i), ms));
    ([[330, 'd1'], [870, 'd2'], [1350, 'd3']] as const).forEach(([ms, c]) => this.later(() => this.add(c), ms));
    ([[1350, 't'], [1890, ''], [2160, 't']] as const).forEach(([ms, p]) => this.later(() => this.pose(K, p), ms));
    this.later(() => this.pose(M, 'r'), 600); this.later(() => this.pose(M, ''), 2100);
  }
  private lift() { this.phone.classList.remove('d1', 'd2', 'd3'); this.tiles[1].classList.add('lift'); this.later(() => this.deal(), 560); }
  private marks() {
    this.tiles.forEach((t, i) => { t.classList.remove('lift', 'gz'); t.classList.toggle('pick', i === 1); t.classList.toggle('rest', i !== 1); t.classList.toggle('r2', i === 2); });
    this.$('card').style.setProperty('--dx', '-12px');
  }
  private deal() {
    this.pose(this.$('kaew'), ''); this.pose(this.$('mango2'), ''); this.marks(); this.cls(['k', 'dk', 'dealt', 'dealing']); this.fill();
    this.later(() => { this.phone.classList.remove('dealing'); this.add('txt', 'pgp', 'dkt', 'sy'); this.fitText(); }, 1300);
    this.later(() => this.add('p1'), 1600); this.later(() => this.add('p2'), 2400); this.later(() => this.add('p3'), 3200);
    this.later(() => { this.state = 'read'; this.phone.classList.remove('dkt', 'sy'); this.add('rd', 'col', 'pk', 'tiltk'); }, 4100);
    this.later(() => this.phone.classList.remove('pk'), 8600);
  }
  /** the finished reading: opened again the same day, on another phone, or with reduced motion */
  private read(again: boolean) {
    this.clear(); this.state = 'read'; this.marks(); this.cls(['k', 'dk', 'dealt', 'txt', 'pgp', 'p1', 'p2', 'p3', 'rd', 'col', ...(again ? ['again'] : [])]); this.fill(); this.$('scroll').scrollTop = 0;
  }
  private wire() {
    const on = (id: string, fn: () => void) => this.$(id).addEventListener('click', fn);
    this.tiles.forEach((t) => t.addEventListener('click', () => { void this.tap(t.dataset.k as Topic); }));
    on('back', () => this.h.onClose()); on('endB', () => this.h.onEnd(this.topic)); on('postT', () => this.h.onPost()); on('shr', () => this.h.onShare());
    const ans = (y: 0 | 1) => { this.d = { ...this.d, rec: this.h.onTrue(y), verdict: false }; this.recLine(); this.phone.classList.remove('vd'); this.phone.classList.add('vdone'); };
    on('vYes', () => ans(1)); on('vNo', () => ans(0));
    on('seal', () => { if (this.phone.classList.contains('broken')) return; this.phone.classList.remove('shake'); void this.phone.offsetWidth; this.add('shake'); });
    this.root.querySelectorAll<HTMLElement>('.wt button').forEach((b) => b.addEventListener('click', () => {
      this.wk = b.dataset.w || '1'; this.root.querySelectorAll('.wt button').forEach((o) => o.classList.toggle('on', o === b)); this.whyText(); }));
    on('flag', () => { const f = this.$('flag'); if (f.dataset.on) return; f.dataset.on = '1'; f.textContent = this.x('flagged'); this.h.onFlag(`c${this.cur().card + 1}_${this.topic}`); });
  }
}
