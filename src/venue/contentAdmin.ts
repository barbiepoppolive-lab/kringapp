/**
 * Admin "Content" (#content, #content/<YYYY-MM-DD>), 15 Dec, m420: the founder's review gate for the daily 6 pieces.
 * One card per piece: the Reel plays inline (cover as poster) or the carousel slides swipe; title; Thai caption with the
 * English meaning under each line; slot time in Bangkok and India time; platforms; status chip; Approve / Change (note +
 * 4 quick chips) / Drop. Sticky "Approve all (N)". Held / failed pieces say why. Nothing here posts: the publisher
 * (tools/content_machine/publish_due.py) only takes approved rows at their slot time.
 */
import { el, rpc, v5Client } from './shared';
import {
  BUCKET, CHIP, EMPTY_TEXT, NOTE_MAX, QUICK_CHIPS, actionsFor, approvable, approveLabel, captionPairs, contentErr, dayOptions, mediaPlan,
  noteProblem, pathsToSign, pickDay, platformLine, shownStatus, slotLine, toggleChip, tomorrowDay, dayChipLabel, waitingCount, type ContentRow,
} from './contentLogic';
import { FINAL_STAGE, SCRIPT_STAGE, labelSwitch, rejectBox, scriptEditor } from './contentScript';   // 26 Dec: edit a script in place, reject with a reason, AI label switch

type Kid = Node | string | null | undefined | false;
const CSS_ID = 'kr-content-css';
function css() {
  if (document.getElementById(CSS_ID)) return;
  document.head.append(el('style', { id: CSS_ID }, [
    '.cq-days{display:flex;gap:8px;overflow-x:auto;padding:2px 0 12px;scrollbar-width:none}.cq-days::-webkit-scrollbar{display:none}',
    '.cq-days a{flex:none;padding:8px 14px;border-radius:999px;background:var(--s2);color:var(--dim);font-weight:700;font-size:14px;text-decoration:none;min-height:40px;display:flex;align-items:center}',
    '.cq-days a.on{background:var(--grad);color:#fff}',
    '.cq-card{background:var(--s1);border-radius:22px;padding:14px;margin:0 0 16px}',
    '.cq-top{display:flex;align-items:center;gap:8px;margin-bottom:10px}.cq-top .cq-slot{font:800 15px var(--h);color:var(--pink)}.cq-top .grow{flex:1}',
    '.cq-media{position:relative;border-radius:16px;overflow:hidden;background:#000;aspect-ratio:9/16;max-height:38vh;margin:0 auto 12px}',
    '.cq-media video{width:100%;height:100%;object-fit:contain;display:block;background:#000}',
    '.cq-slides{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;height:100%;scrollbar-width:none}.cq-slides::-webkit-scrollbar{display:none}',
    '.cq-slides img{flex:none;width:100%;height:100%;object-fit:contain;scroll-snap-align:center;background:#000}',
    '.cq-count{position:absolute;top:10px;right:10px;background:rgba(0,0,0,.6);color:#fff;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700}',
    '.cq-none{display:flex;align-items:center;justify-content:center;color:var(--faint);aspect-ratio:auto;height:120px}',
    '.cq-title{font:700 18px/1.3 var(--h);margin:0 0 6px}',
    '.cq-meta{color:var(--dim);font-size:13.5px;margin:2px 0}',
    '.cq-cap{background:var(--s2);border-radius:14px;padding:10px 12px;margin:10px 0}.cq-cap .th{display:block;font-size:15px;white-space:pre-wrap}',
    '.cq-cap .en{display:block;color:var(--dim);font-size:13.5px;margin:2px 0 8px;white-space:pre-wrap}.cq-cap .en:last-child{margin-bottom:0}',
    '.cq-why{color:var(--dim);font-size:13.5px;margin:6px 0}',
    '.cq-reason{display:flex;gap:8px;align-items:flex-start;border-radius:12px;padding:10px 12px;margin:8px 0;background:rgba(255,90,107,.1);color:var(--bad);font-weight:600;font-size:14px}',
    '.cq-note{border-radius:12px;padding:8px 12px;margin:8px 0;background:rgba(255,196,77,.08);color:var(--warn);font-size:14px}',
    '.cq-btns{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:8px;margin-top:10px}',
    '.cq-btns button{min-height:46px;border-radius:14px;font-weight:800;font-size:15px;border:0;color:#fff;background:var(--s3)}',
    '.cq-btns .ok{background:var(--grad)}.cq-btns .bad{color:var(--bad)}',
    '.cq-chg{margin-top:10px}.cq-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}',
    '.cq-chips button{border:1px solid var(--line2);background:transparent;color:var(--text);border-radius:999px;padding:7px 12px;font-size:13.5px;font-weight:700;min-height:36px}',
    '.cq-chips button.on{border-color:var(--pink);background:rgba(255,79,163,.14)}',
    '.cq-chg .line{display:flex;gap:8px}.cq-chg input{flex:1;min-width:0;min-height:46px;border-radius:12px;border:1px solid var(--line2);background:var(--s2);color:var(--text);padding:0 12px;font-size:15px}',
    '.cq-chg .line button{min-height:46px;border-radius:12px;border:0;background:var(--grad);color:#fff;font-weight:800;padding:0 16px}',
    '.cq-msg{font-size:13.5px;margin-top:6px}.cq-msg.err{color:var(--bad)}',
    '.cq-all{position:fixed;left:0;right:0;bottom:calc(66px + var(--bot,0px));z-index:19;padding:10px 16px 8px;background:linear-gradient(to top,var(--bg) 60%,rgba(11,10,18,0))}.cq-all:empty{display:none}.cq-all button{display:block;max-width:528px;margin:0 auto}',
    '.cq-all button{width:100%;min-height:54px;border-radius:16px;border:0;background:var(--grad);color:#fff;font:800 17px var(--h);box-shadow:0 8px 24px rgba(91,108,255,.35)}',
    '.cq-empty{background:var(--s1);border-radius:20px;padding:22px;text-align:center;color:var(--dim)}',
    '.cq-hd{display:flex;align-items:center;gap:10px;margin:4px 0 12px}.cq-hd h1{font:800 26px var(--h);margin:0;flex:1}.cq-hd .sub{color:var(--dim);font-size:14px}',
  ].join('')));
}

async function signAll(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const c = await v5Client();
  const { data } = await c.storage.from(BUCKET).createSignedUrls(paths, 3600);
  const out: Record<string, string> = {};
  for (const row of data || []) if (row.signedUrl && row.path) out[row.path] = row.signedUrl;
  return out;
}

function mediaBox(r: ContentRow, urls: Record<string, string>): HTMLElement {
  const plan = mediaPlan(r);
  if (plan.kind === 'video' && urls[plan.video]) {
    const v = el('video', { controls: true, playsinline: true, 'webkit-playsinline': true, preload: 'metadata', src: urls[plan.video], 'data-video': r.id,
      poster: plan.poster ? urls[plan.poster] : undefined });
    return el('div', { class: 'cq-media' }, v);
  }
  if (plan.kind === 'slides' && plan.slides.some((p) => urls[p])) {
    const shown = plan.slides.filter((p) => urls[p]);
    const count = el('span', { class: 'cq-count' }, `1 / ${shown.length}`);
    const strip = el('div', { class: 'cq-slides', 'data-slides': r.id }, ...shown.map((p, i) => el('img', { src: urls[p], alt: `Slide ${i + 1}`, loading: i ? 'lazy' : 'eager' })));
    strip.addEventListener('scroll', () => { const i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth)); count.textContent = `${Math.min(i + 1, shown.length)} / ${shown.length}`; }, { passive: true });
    return el('div', { class: 'cq-media' }, strip, count);
  }
  return el('div', { class: 'cq-media cq-none' }, 'Media not uploaded yet');
}

export function contentCard(r: ContentRow, urls: Record<string, string>, onChanged: (row: ContentRow) => void, now: number = Date.now()): HTMLElement {
  const st = shownStatus(r, now);
  const chip = CHIP[st.status];
  const msg = el('div', { class: 'cq-msg' });
  const say = (t: string, bad = false) => { msg.className = 'cq-msg' + (bad ? ' err' : ''); msg.textContent = t; };
  const isScript = r.stage === SCRIPT_STAGE; const open = st.status === 'review' || st.status === 'change';
  let okBtn: HTMLElement | null = null;
  const script = isScript && open ? scriptEditor(r, (ch) => { if (okBtn) okBtn.textContent = ch ? 'Save + approve' : 'Approve'; }) : null;
  const label = r.stage === FINAL_STAGE && open ? labelSwitch() : null;
  const pairs = script ? [] : captionPairs(r.caption_th, r.caption_en);
  const card = el('div', { class: 'cq-card', 'data-piece': r.id, 'data-status': st.status },
    el('div', { class: 'cq-top' }, el('span', { class: 'cq-slot' }, `Slot ${r.slot}`), el('span', { class: 'pill' }, r.format === 'reel' ? 'Reel' : 'Carousel'),
      el('span', { class: 'grow' }), el('span', { class: 'pill ' + chip.cls, 'data-chip': st.status }, chip.label)),
    script && !r.media.length ? null : mediaBox(r, urls),   // a script has no pictures yet: no black box
    el('h2', { class: 'cq-title' }, r.title_en || 'Untitled piece'),
    el('p', { class: 'cq-meta', 'data-slot-time': '1' }, slotLine(r.slot_time)),
    el('p', { class: 'cq-meta', 'data-platforms': '1' }, platformLine(r)),
    st.reason ? el('div', { class: 'cq-reason', 'data-reason': '1' }, '⚠ ', st.reason) : null,
    r.founder_note ? el('div', { class: 'cq-note' }, 'Your note: ' + r.founder_note) : null,
    pairs.length ? el('div', { class: 'cq-cap', 'data-caption': '1' }, ...pairs.flatMap((p) => [el('span', { class: 'th', lang: 'th' }, p.th), el('span', { class: 'en' }, p.en)])) : null,
    script ? script.node : null, label ? label.node : null,
    r.why_en ? el('p', { class: 'cq-why' }, (r.stage ? r.stage + ' · ' : '') + 'Why it should work: ' + r.why_en) : null);

  const btns = el('div', { class: 'cq-btns' });
  const chgBox = el('div', {});
  const lock = (on: boolean) => btns.querySelectorAll('button').forEach((b) => { (b as HTMLButtonElement).disabled = on; });
  const decide = async (action: 'approve' | 'change' | 'drop', note: string | null) => {
    lock(true); say('Saving…');
    try {
      const row = await rpc<ContentRow>('kr8_admin_content_decide', { p_id: r.id, p_action: action, p_note: note });
      onChanged(row);
    } catch (e) { lock(false); say(contentErr(e), true); }
  };
  for (const a of actionsFor(st.status)) {
    if (a === 'approve') {
      const b = el('button', { type: 'button', class: 'ok', id: 'cqApprove-' + r.id }, script ? 'Approve' : approveLabel(st.status));
      okBtn = b;
      b.onclick = () => { let n: string | null = null; try { n = (script || label)?.note() ?? null; } catch (e) { say((e as Error).message, true); return; } void decide('approve', n); };
      btns.append(b);
    } else if (a === 'change') {
      const b = el('button', { type: 'button', id: 'cqChange-' + r.id }, 'Change');
      b.onclick = () => { if (!chgBox.firstChild) chgBox.replaceChildren(changeBox(r, (note) => void decide('change', note))); else chgBox.replaceChildren(); };
      btns.append(b);
    } else {
      const b = el('button', { type: 'button', class: 'bad', id: 'cqDrop-' + r.id }, isScript ? 'Reject' : 'Drop');
      b.onclick = () => { if (!isScript) { void decide('drop', null); return; } if (chgBox.firstChild) chgBox.replaceChildren(); else chgBox.replaceChildren(rejectBox((why) => void decide('drop', why))); };
      btns.append(b);
    }
  }
  if (st.status === 'posted') {
    const links = Object.entries(r.posted || {}).filter(([, v]) => v?.ok && v.link);
    card.append(el('div', { class: 'cq-meta' }, ...links.flatMap(([k, v], i) => [i ? ' · ' : '', el('a', { href: v.link!, target: '_blank', rel: 'noopener noreferrer', class: 'link' }, `Open on ${k}`)])));
  }
  card.append(btns, chgBox, msg);
  return card;
}

function changeBox(r: ContentRow, send: (note: string) => void): HTMLElement {
  const input = el('input', { type: 'text', maxlength: String(NOTE_MAX), placeholder: 'What should change?', id: 'cqNote-' + r.id, enterkeyhint: 'send' }) as HTMLInputElement;
  const msg = el('div', { class: 'cq-msg err' });
  const chips = el('div', { class: 'cq-chips' }, ...QUICK_CHIPS.map((c) => {
    const b = el('button', { type: 'button', 'data-chip-note': c }, c);
    b.onclick = () => { input.value = toggleChip(input.value, c); paint(); };
    return b;
  }));
  const paint = () => chips.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', input.value.split(/\s*·\s*/).includes(b.dataset.chipNote || '')));
  input.oninput = paint;
  const go = el('button', { type: 'button', id: 'cqSendChange-' + r.id }, 'Send');
  const submit = () => { const p = noteProblem(input.value); if (p) { msg.textContent = p; return; } send(input.value.trim()); };
  go.onclick = submit;
  input.onkeydown = (e) => { if (e.key === 'Enter') submit(); };
  setTimeout(() => input.focus(), 0);
  return el('div', { class: 'cq-chg' }, chips, el('div', { class: 'line' }, input, go), msg);
}

let loadSeq = 0;
/** Renders the whole Content page into `root` (the old admin's #app). */
export async function contentView(root: HTMLElement, askedDay?: string, tabbar?: () => HTMLElement): Promise<void> {
  css();
  const day = pickDay(askedDay);
  const seq = ++loadSeq;
  const tmr = tomorrowDay();
  const days = el('nav', { class: 'cq-days', 'aria-label': 'Day' }, ...dayOptions().map((d) =>
    el('a', { href: '#content/' + d.day, class: d.day === day ? 'on' : '', 'data-day': d.day, ...(d.day === tmr ? { id: 'cqTomorrow' } : {}) }, d.label)));
  // 17 Dec: "Tomorrow · N" (pieces in review for tomorrow), so the founder can approve ahead. Count only; Today stays the default.
  const tmrChip = days.querySelector<HTMLElement>('#cqTomorrow');
  const setTmr = (rows: ContentRow[]) => { if (tmrChip) tmrChip.textContent = dayChipLabel('Tomorrow', waitingCount(rows)); };
  const sub = el('span', { class: 'sub' }, 'Loading…');
  const list = el('div', { id: 'cqList' });
  const allBox = el('div', { class: 'cq-all', id: 'cqAll' });
  const page = el('div', { class: 'scr', id: 'cqPage' },
    el('div', { class: 'cq-hd' }, el('a', { class: 'icb', href: '#inbox', 'aria-label': 'Back' }, '‹'), el('h1', {}, 'Content'), sub),
    days, list, allBox);
  root.replaceChildren(page, ...(tabbar ? [tabbar()] : []));
  window.scrollTo?.(0, 0);

  let rows: ContentRow[]; let urls: Record<string, string> = {};
  try {
    rows = await rpc<ContentRow[]>('kr8_admin_content_list', { p_day: day });
    urls = await signAll(pathsToSign(rows)).catch(() => ({}));
  } catch (e) { if (seq === loadSeq) { sub.textContent = ''; list.replaceChildren(el('p', { class: 'err' }, contentErr(e))); } return; }
  if (seq !== loadSeq) return;
  paintList(rows, urls, day, sub, list, allBox, day === tmr ? setTmr : undefined);
  if (day !== tmr) void rpc<ContentRow[]>('kr8_admin_content_list', { p_day: tmr }).then((r) => setTmr(r || [])).catch(() => { /* plain label */ });
}

function paintList(rows: ContentRow[], urls: Record<string, string>, day: string, sub: HTMLElement, list: HTMLElement, allBox: HTMLElement,
  onCount?: (rows: ContentRow[]) => void) {
  const now = Date.now();
  onCount?.(rows);
  const n = rows.length;
  const waiting = approvable(rows, now).length;
  sub.textContent = n ? `${n} piece${n === 1 ? '' : 's'} · ${waiting} waiting` : '';
  const onChanged = (row: ContentRow) => {
    const i = rows.findIndex((x) => x.id === row.id);
    if (i >= 0) rows[i] = { ...rows[i], ...row };
    paintList(rows, urls, day, sub, list, allBox, onCount);
  };
  if (!n) {
    list.replaceChildren(el('div', { class: 'cq-empty', id: 'cqEmpty' }, day === pickDay(undefined) ? EMPTY_TEXT : day === tomorrowDay() ? 'Tomorrow’s pieces are not ready yet.' : 'No pieces on this day.'));
    allBox.replaceChildren();
    return;
  }
  // keep a playing video playing: only replace the cards whose status changed
  const old = new Map([...list.querySelectorAll<HTMLElement>('[data-piece]')].map((c) => [c.dataset.piece!, c]));
  const kids: Kid[] = rows.map((r) => {
    const prev = old.get(r.id);
    if (prev && prev.dataset.status === shownStatus(r, now).status && !prev.querySelector('.cq-msg.err:not(:empty)')) return prev;
    return contentCard(r, urls, onChanged, now);
  });
  list.replaceChildren(...(kids.filter(Boolean) as Node[]));
  const can = approvable(rows, now);
  const pg = document.getElementById('cqPage');
  if (pg) pg.style.paddingBottom = can.length ? 'calc(180px + var(--bot,0px))' : '';
  if (!can.length) { allBox.replaceChildren(); return; }
  const b = el('button', { type: 'button', id: 'cqApproveAll' }, `Approve all (${can.length})`);
  b.onclick = async () => {
    b.disabled = true; b.textContent = 'Approving…';
    try {
      await rpc<number>('kr8_admin_content_approve_all', { p_day: day });
      const fresh = await rpc<ContentRow[]>('kr8_admin_content_list', { p_day: day });
      rows.splice(0, rows.length, ...fresh);
      paintList(rows, urls, day, sub, list, allBox, onCount);
    } catch (e) { b.disabled = false; b.textContent = `Approve all (${can.length})`; allBox.append(el('p', { class: 'err' }, contentErr(e))); }
  };
  allBox.replaceChildren(b);
}


/**
 * Glowing card for the top of Needs you (same look as the Reddit card): "N pieces to review" → #content.
 * Hidden when nothing waits or before m420 is applied.
 */
export function contentNeedsCard(): HTMLElement {
  const box = el('div', { id: 'v2Content' });
  if (!document.getElementById('kr-content-card-css')) document.head.append(el('style', { id: 'kr-content-card-css' },
    '#v2Content a{display:flex;align-items:center;gap:14px;margin:0 0 14px;padding:16px;border-radius:16px;background:#15131d;color:#fff;text-decoration:none}' +
    '#v2Content .n{font:800 28px/1 inherit;color:#ff4fa3;min-width:30px;text-align:center}#v2Content b{display:block;font-size:16px}#v2Content small{display:block;color:#a9a3b8;margin-top:3px;font-size:13px}'));
  const tmr = tomorrowDay();
  void Promise.all([
    rpc<ContentRow[]>('kr8_admin_content_list', { p_day: null }).then((r) => waitingCount(r || [])),
    rpc<ContentRow[]>('kr8_admin_content_list', { p_day: tmr }).then((r) => waitingCount(r || [])).catch(() => 0),
  ]).then(([n, t]) => {
    if (!n && !t) return;
    // 17 Dec: today's count as before; tomorrow's waiting pieces in the small line. Only tomorrow waiting -> opens tomorrow.
    const small = [n ? 'Approve, change or drop' : '', t ? `Tomorrow: ${t} waiting` : 'nothing posts without your OK'].filter(Boolean).join(' · ');
    box.replaceChildren(el('a', { class: 'kr-glow', href: n ? '#content' : '#content/' + tmr, id: 'v2ContentGo' }, el('span', { class: 'n' }, String(n || t)),
      el('span', { style: 'flex:1' }, el('b', {}, n ? 'Review today’s content' : 'Review tomorrow’s content'), el('small', { id: 'v2ContentTmr' }, small)),
      el('span', { style: 'font-size:22px;color:#4f8cff' }, '›')));
  }).catch(() => { /* card stays hidden */ });
  return box;
}
