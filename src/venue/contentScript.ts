/**
 * Script and finished-post extras on the admin Content card (26 Dec, daily content pipeline). Nothing new in the database:
 * what he does here travels in the note that kr8_admin_content_decide already takes with approve and drop.
 *   his new English lines   ->  "1> new words | 4> new words | caption> new words"
 *   more like this          ->  "MORE LIKE THIS"
 *   AI label on a finished post -> "AI LABEL ON" / "AI LABEL OFF" (unset until he decides)
 * The laptop conductor (explore/content/pipeline/pipe.py) reads exactly these words.
 */
import { el } from './shared';
import { NOTE_MAX, type ContentRow } from './contentLogic';

export const SCRIPT_STAGE = 'Script to approve';
export const FINAL_STAGE = 'Finished post';
export const REJECT_CHIPS = ['Not about Kring', 'Not funny', 'Seen before', 'Wrong picture idea'] as const;
export type ScriptLine = { key: string; th: string; en: string; picture: string };

/** "3. They believed me.  [Picture: a bed full of flowers]" and its Thai line, side by side. */
export function scriptLines(r: Pick<ContentRow, 'caption_th' | 'caption_en'>): ScriptLine[] {
  const th = (r.caption_th || '').split('\n'); const en = (r.caption_en || '').split('\n'); const out: ScriptLine[] = [];
  en.forEach((l, i) => {
    const m = l.match(/^(\d+)\.\s*(.*?)\s*(?:\[Picture:\s*(.*?)\]?)?\s*$/);
    if (m) { out.push({ key: m[1], th: (th[i] || '').replace(/^\d+\.\s*/, ''), en: m[2], picture: m[3] || '' }); return; }
    const c = l.match(/^Caption:\s*(.*)$/); if (c) out.push({ key: 'caption', th: (th[i] || '').replace(/^แคปชัน:\s*/, ''), en: c[1], picture: '' });
  });
  return out;
}
const clean = (s: string) => s.replace(/[|>\n]+/g, ' ').replace(/\s+/g, ' ').trim();
/** The note for his edits, or null when nothing changed. Throws when it does not fit. */
export function editNote(lines: ScriptLine[], now: Record<string, string>, more: boolean): string | null {
  const parts = lines.filter((l) => clean(now[l.key] ?? l.en) !== clean(l.en) && clean(now[l.key] ?? '')).map((l) => `${l.key}> ${clean(now[l.key])}`);
  if (more) parts.push('MORE LIKE THIS');
  const n = parts.join(' | ');
  if (n.length > NOTE_MAX) throw new Error(`Too many changes for one go (${n.length} of ${NOTE_MAX} letters). Tap Change and describe them instead.`);
  return n || null;
}
export const labelNote = (v: 'on' | 'off' | null) => (v ? `AI LABEL ${v.toUpperCase()}` : null);

const CSS = '.cs-l{margin:0 0 14px}.cs-l .n{color:var(--pink);font-weight:800;font-size:13px}.cs-l .th{display:block;font-size:15px;margin:2px 0 6px}.cs-l textarea{display:block;width:100%;box-sizing:border-box;min-height:46px;border-radius:12px;border:0;background:var(--s2);color:var(--text);padding:10px 12px;font:inherit;font-size:15px;line-height:1.35;resize:none;overflow:hidden}'
  + '.cs-l textarea.ed{box-shadow:inset 0 0 0 2px var(--pink)}.cs-l .pic{display:block;color:var(--dim);font-size:13px;margin-top:5px}.cs-row{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.cs-row button{min-height:44px;border-radius:999px;border:0;background:var(--s2);color:var(--text);padding:0 16px;font-weight:700;font-size:14px}.cs-row button.on{background:var(--pink);color:#fff}.cs-row span{align-self:center;color:var(--dim);font-size:13.5px}';
function css() { if (!document.getElementById('kr-cs-css')) document.head.append(el('style', { id: 'kr-cs-css' }, CSS)); }

/** The editable script. `note()` gives what approve must send; `onEdit` lets the card rename its button. */
export function scriptEditor(r: ContentRow, onEdit: (changed: boolean) => void): { node: HTMLElement; note: () => string | null } {
  css(); const lines = scriptLines(r); const now: Record<string, string> = {}; let more = false;
  const changed = () => lines.some((l) => clean(now[l.key] ?? l.en) !== clean(l.en) && !!clean(now[l.key] ?? ''));
  const rows = lines.map((l) => {
    const t = el('textarea', { rows: '1', 'data-line': l.key, 'aria-label': l.key === 'caption' ? 'Caption in English' : `Line ${l.key} in English` }) as HTMLTextAreaElement; t.value = l.en;
    const fit = () => { t.style.height = 'auto'; t.style.height = `${Math.max(46, t.scrollHeight)}px`; };
    t.oninput = () => { now[l.key] = t.value; t.classList.toggle('ed', clean(t.value) !== clean(l.en)); fit(); onEdit(changed()); }; setTimeout(fit, 0);
    return el('div', { class: 'cs-l' }, el('span', { class: 'n' }, l.key === 'caption' ? 'Caption' : `Slide ${l.key}`), el('span', { class: 'th', lang: 'th' }, l.th), t, l.picture ? el('span', { class: 'pic' }, 'Picture: ' + l.picture) : null);
  });
  const heart = el('button', { type: 'button', 'data-more': '1' }, '♥ More like this'); heart.onclick = () => { more = !more; heart.classList.toggle('on', more); };
  return { node: el('div', { 'data-script': r.id }, ...rows, el('div', { class: 'cs-row' }, heart)), note: () => editNote(lines, now, more) };
}
/** AI label switch on a finished post: nothing chosen until he chooses. */
export function labelSwitch(): { node: HTMLElement; note: () => string | null } {
  css(); let v: 'on' | 'off' | null = null; const mk = (x: 'on' | 'off') => { const b = el('button', { type: 'button', 'data-ai': x }, x === 'on' ? 'On' : 'Off'); b.onclick = () => { v = v === x ? null : x; [on, off].forEach((q) => q.classList.toggle('on', q.dataset.ai === v)); }; return b; };
  const on = mk('on'); const off = mk('off');
  return { node: el('div', { class: 'cs-row' }, el('span', {}, 'AI label:'), on, off), note: () => labelNote(v) };
}
/** Reject needs one tap of a reason, or his own words. */
export function rejectBox(send: (why: string) => void): HTMLElement {
  css(); const i = el('input', { type: 'text', maxlength: String(NOTE_MAX), placeholder: 'Or in your words, then Send' }) as HTMLInputElement;
  const go = el('button', { type: 'button', class: 'on' }, 'Send'); go.onclick = () => { if (i.value.trim()) send(i.value.trim()); };
  return el('div', {}, el('div', { class: 'cs-row' }, ...REJECT_CHIPS.map((c) => { const b = el('button', { type: 'button', 'data-why': c }, c); b.onclick = () => send(c); return b; })), el('div', { class: 'cs-row' }, i, go));
}
