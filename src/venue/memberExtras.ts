/**
 * Admin member page, 8 Dec 2026: the member's FACE-CHECK photos and CHAT HISTORY. Read only. English only.
 * Every open is logged on the server (kr8_admin_view_log) by the RPC itself; nothing is fetched until the founder opens the section.
 */
import { el, rpc, v5Client } from './shared';
import { openSheet } from './adminSheet';
import { whenBkk, hasThai, ago } from './adminV3Logic';
import { isChatSummary, chatLine } from './adminHomeLogic';

export interface FacePhoto { id: string; status: string; at: string; reason: string | null; selfie_path: string }
export interface ChatThread { thread: string; other: string; name: string; no: number | null; photo: string | null; kind: ThreadKind; last_at: string; n: number; last: string | null }
export interface ChatMsg { id: number; at: string; from_member: boolean; sender: string; body: string; en: string | null }
export type ThreadKind = 'twin' | 'secret' | 'reel' | 'help' | 'chat';

export const KIND_NAME: Record<ThreadKind, string> = { twin: 'Twin chat', secret: 'Secret chat', reel: 'Reel chat', help: 'Help / team chat', chat: 'Chat' };
export const kindName = (k: string): string => KIND_NAME[k as ThreadKind] || 'Chat';
/** messages that still need an English line: they have Thai (or other non-Latin) text and no stored English */
export const needsEnglish = (m: Pick<ChatMsg, 'body' | 'en'>): boolean => !m.en && hasThai(m.body);
export const chunk = <T,>(a: T[], n: number): T[][] => { const o: T[][] = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };

const FACE_STATUS: Record<string, string> = { approved: 'Passed', pending: 'Waiting for you', rejected: 'Refused' };

/** short-lived (2 minutes) links: bucket kr8-verify can only be read by an admin session */
export async function sign(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data } = await (await v5Client()).storage.from('kr8-verify').createSignedUrls(paths, 120);
  return Object.fromEntries((data || []).filter((d) => d.path && d.signedUrl).map((d) => [d.path as string, d.signedUrl as string]));
}

function lazyFold(title: string, id: string, fill: (box: HTMLElement) => Promise<void>): HTMLElement {
  const box = el('div', { class: 'a3-xbox', id: `${id}Box` });
  const d = el('details', { class: 'a3-fold', id }, el('summary', {}, title), box);
  let done = false;
  d.addEventListener('toggle', () => {
    if (!d.open || done) return; done = true;
    box.replaceChildren(el('p', { class: 'a3-sub' }, 'Loading…'));
    fill(box).catch(() => { done = false; box.replaceChildren(el('p', { class: 'err' }, 'Could not load. Close and open again.')); });
  });
  return d;
}

async function fillFaces(box: HTMLElement, uid: string, max = 6) {
  const rows = (await rpc<FacePhoto[]>('kr8_admin_member_faces', { p_user: uid })).slice(0, max);
  if (!rows.length) { box.replaceChildren(el('p', { class: 'a3-sub' }, 'No face-check photo is kept for this member (none taken, or removed after 30 days, or deleted by the member).')); return; }
  const urls = await sign(rows.map((r) => r.selfie_path)).catch(() => ({} as Record<string, string>));
  box.replaceChildren(el('p', { class: 'a3-sub' }, 'Photos open for 2 minutes. Each time you open them it is written to the admin view log.'),
    el('div', { class: 'a3-faces' }, ...rows.map((r) => {
      const u = urls[r.selfie_path];
      const img = u ? el('img', { class: 'a3-face', src: u, alt: 'Face-check selfie', loading: 'lazy' }) : el('span', { class: 'a3-face none' }, 'Photo could not open');
      const card = el('button', { type: 'button', class: 'a3-facecard', 'data-id': r.id }, img, el('b', {}, FACE_STATUS[r.status] || r.status), el('small', {}, whenBkk(r.at)));
      card.onclick = () => openSheet({ kind: 'face', id: r.id, title: `Face check · ${FACE_STATUS[r.status] || r.status}`, why: `Selfie taken ${whenBkk(r.at)} (Bangkok time).${r.reason ? ` Reason: ${r.reason.split('\n').pop()}` : ''}`,
        evidence: [u ? el('img', { class: 'a3-facebig', src: u, alt: 'Face-check selfie' }) : 'The link has expired. Close and open the section again.'] });
      return card;
    })));
}
/** older lazy section (kept for the old pages) */
export function faceSection(uid: string): HTMLElement {
  return lazyFold('Face-check photos', 'memberFaces', (box) => fillFaces(box, uid));
}
/** member page, near the top: the face-check selfies, loaded as soon as the page opens */
export function faceTop(uid: string): HTMLElement {
  const box = el('div', { class: 'a3-xbox', id: 'memberFacesBox' }, el('p', { class: 'a3-sub' }, 'Loading…'));
  fillFaces(box, uid).catch(() => box.replaceChildren(el('p', { class: 'err' }, 'Could not load the face-check photos.')));
  return el('section', { class: 'a3-sec h-top', id: 'memberFaces' }, el('h2', {}, 'Face-check selfie'), box);
}

function chatRows(uid: string, rows: ChatThread[]): HTMLElement[] {
  return rows.map((t) => {
    const av = t.photo ? el('img', { class: 'a3-mav sm', src: t.photo, alt: '' }) : el('span', { class: 'a3-mav sm none' }, (t.name || '?').slice(0, 1).toUpperCase());
    const row = el('button', { type: 'button', class: 'a3-line a3-chat', 'data-thread': t.thread }, av,
      el('span', { class: 'grow' }, el('b', {}, `${t.name}${t.no != null ? ` #${t.no}` : ''}`), el('small', {}, `${kindName(t.kind)} · ${t.n} message${t.n === 1 ? '' : 's'} · ${whenBkk(t.last_at)}`),
        t.last ? el('small', { class: 'h-last' }, t.last) : null),
      el('span', { class: `a3-chip ${t.kind === 'help' ? 'on' : t.kind === 'secret' ? 'off' : ''}` }, kindName(t.kind)));
    row.onclick = () => threadSheet(uid, t);
    return row;
  });
}
export function chatSection(uid: string): HTMLElement {
  return lazyFold('Chat history', 'memberChats', async (box) => {
    const rows = await rpc<ChatThread[]>('kr8_admin_member_chats', { p_user: uid });
    if (!rows.length) { box.replaceChildren(el('p', { class: 'a3-sub' }, 'No chats.')); return; }
    box.replaceChildren(el('p', { class: 'a3-sub' }, 'Tap a chat to read it. Each time you open one it is written to the admin view log.'), ...chatRows(uid, rows));
  });
}
/** member page, near the top: chat numbers (chats, messages in 7 days, last message) and the chat list, loaded as soon as the page opens */
export function chatTop(uid: string): HTMLElement {
  const box = el('div', { class: 'a3-xbox', id: 'memberChatsBox' }, el('p', { class: 'a3-sub' }, 'Loading…'));
  const stat = el('p', { class: 'h-chatsum', id: 'chatSummary' }, '');
  Promise.all([rpc<unknown>('kr8_admin_member_chat_summary', { p_user: uid }), rpc<ChatThread[]>('kr8_admin_member_chats', { p_user: uid })]).then(([sum, rows]) => {
    if (isChatSummary(sum)) stat.textContent = chatLine(sum, (iso) => ago(iso));
    box.replaceChildren(...(rows.length ? [el('p', { class: 'a3-sub' }, 'Tap a chat to read the whole conversation, English under Thai. Each time you open one it is written to the admin view log.'), ...chatRows(uid, rows)] : [el('p', { class: 'a3-sub' }, 'This member has no chats yet.')]));
  }).catch(() => box.replaceChildren(el('p', { class: 'err' }, 'Could not load the chats.')));
  return el('section', { class: 'a3-sec h-top', id: 'memberChats' }, el('h2', {}, 'Chats'), stat, box);
}

function threadSheet(uid: string, t: ChatThread) {
  openSheet({ kind: 'chat', id: t.thread, title: `${kindName(t.kind)} with ${t.name}`, why: `Every message, oldest first. Times are Bangkok time. English is shown under each Thai message.`, evidence: [], load: async (body) => {
    const slot = el('div', { class: 'a3-thread', id: 'chatThread' }, el('small', { class: 'xs-line' }, 'Loading messages…'));
    body.append(slot);
    const msgs = await rpc<ChatMsg[]>('kr8_admin_chat_thread', { p_user: uid, p_thread: t.thread });
    const enEls = new Map<number, HTMLElement>();
    slot.replaceChildren(...(msgs.length ? msgs.map((m) => {
      const en = m.en ? el('small', { class: 'a3-en' }, m.en) : needsEnglish(m) ? el('small', { class: 'a3-en wait' }, 'English loading…') : null;
      if (en && needsEnglish(m)) enEls.set(m.id, en);
      return el('div', { class: `a3-msg ${m.from_member ? 'me' : 'them'}`, 'data-id': String(m.id) },
        el('span', { class: 'a3-who' }, `${m.sender} · ${whenBkk(m.at)}`), el('p', {}, m.body), en);
    }) : [el('small', { class: 'xs-line' }, 'No messages.')]));
    // English for the rest: the admin-only translate function (kr8-admin-translate) stores each line once, so it is paid for once
    const todo = msgs.filter(needsEnglish);
    for (const part of chunk(todo, 20)) {
      let items: { id: number; status: string; text?: string }[] = [];
      try { const r = await (await v5Client()).functions.invoke('kr8-admin-translate', { body: { message_ids: part.map((m) => m.id), target: 'en' } }); items = (r.data as { items?: typeof items })?.items || []; } catch { /* shown as "not ready" below */ }
      for (const m of part) {
        const node = enEls.get(m.id); if (!node) continue;
        const it = items.find((x) => x.id === m.id);
        if (it?.status === 'ok' && it.text) { node.textContent = it.text; node.classList.remove('wait'); }
        else if (it?.status === 'same') { node.remove(); }
        else { node.textContent = 'English not ready yet'; }
      }
    }
  } });
}
