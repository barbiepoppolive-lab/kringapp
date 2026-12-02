/**
 * m280 (2 Dec 2026, founder): "Pick gender for People search" in Needs you. Members with no gender get one AWS photo check; when it
 * can't decide (no photo, no face, more than one face, under 95 %) the founder picks here: Female · Male · Kathoey · Skip.
 * The pick is used ONLY for the People tab Women/Men filter (kr8_people_gender, src 'admin'). Never shown on the member's card;
 * the member's own later choice replaces it. One member per card. English only (the founder's rule).
 * SELF-CONTAINED: adminV2 adds genderCaseSection(onCount) to Needs you.
 */
import { el, rpc } from './shared';

export interface GenderCase {
  user_id: string; member_no: number | null; first_name: string | null; why: string | null;
  guess: string | null; conf: number | string | null; faces: number | null; verified: boolean; checked_at: string;
}
export type GenderPick = 'female' | 'male' | 'kathoey' | 'skip';
export const GC_BUTTONS: { pick: GenderPick; label: string; cls: string }[] = [
  { pick: 'female', label: 'Female', cls: 'ok' }, { pick: 'male', label: 'Male', cls: 'ok' },
  { pick: 'kathoey', label: 'Kathoey', cls: 'ok' }, { pick: 'skip', label: 'Skip', cls: '' },
];
export const gcTitle = (n: number) => `Pick gender for People search (${n})`;
/** the plain line under the name: why the photo check couldn't decide */
export function gcWhy(c: Pick<GenderCase, 'why' | 'guess' | 'conf' | 'faces'>): string {
  const g = c.guess === 'female' ? 'Female' : c.guess === 'male' ? 'Male' : null;
  const pct = c.conf != null && c.conf !== '' ? Math.round(Number(c.conf)) : null;
  switch (c.why) {
    case 'no_photo': return 'No card photo, so the photo check could not run.';
    case 'no_face': return 'Photo check found no face on the card photo.';
    case 'many_faces': return `Photo check found ${c.faces ?? 'several'} faces on the card photo.`;
    case 'low_conf': return `Photo check not sure${g && pct != null ? ` (guessed ${g}, ${pct}%)` : ''}. Needs 95% to decide alone.`;
    default: return 'Photo check could not decide.';
  }
}
const saved: Record<GenderPick, string> = { female: 'Saved ✓ Female', male: 'Saved ✓ Male', kathoey: 'Saved ✓ Kathoey', skip: 'Skipped ✓' };

let photos: Record<string, string> = {};
async function loadPhotos(ids: string[]) {
  const need = [...new Set(ids.filter(Boolean))].filter((id) => !(id in photos));
  if (!need.length) return;
  const got = await rpc<Record<string, string>>('kr8_admin_v2_photos', { p_users: need }).catch(() => ({} as Record<string, string>));
  for (const id of need) photos[id] = (got && got[id]) || '';
}

function card(c: GenderCase, done: (id: string) => void): HTMLElement {
  const tag = `#${c.member_no ?? '?'}${c.first_name ? ` ${c.first_name}` : ''}`;
  const status = el('small', { class: 'v2sub', id: `gcStatus-${c.user_id}`, role: 'status' }, '');
  const btns: HTMLButtonElement[] = [];
  const pick = (p: GenderPick) => async () => {
    btns.forEach((b) => { b.disabled = true; }); status.textContent = 'Saving…';
    try {
      const r = await rpc<string>('kr8_admin_gender_pick', { p_user: c.user_id, p_pick: p });
      status.textContent = r === 'member_chose' ? 'The member just set their own gender, so nothing to pick ✓' : r === 'gone' ? 'This member deleted their account.' : saved[p];
      window.setTimeout(() => done(c.user_id), 700);
    } catch (e) { status.textContent = `Didn’t save: ${String((e as Error)?.message || e).slice(0, 120)}`; btns.forEach((b) => { b.disabled = false; }); }
  };
  const src = photos[c.user_id];
  return el('article', { class: 'v2card v2item v2case t-a gc-card', 'data-item': `gender:${c.user_id}`, id: `gcCase-${c.user_id}` },
    el('div', { class: 'v2item-top' }, el('span', { class: 'v2chip a' }, 'People search'),
      el('small', { class: 'v2wait' }, c.verified ? 'face-checked' : 'not face-checked yet')),
    el('h3', { class: 'v2q' }, el('a', { href: `#m/${c.user_id}`, style: 'color:inherit' }, tag)),
    el('div', { class: 'v2what', id: `gcWhy-${c.user_id}` }, gcWhy(c)),
    src ? el('img', { src, alt: '', id: `gcPhoto-${c.user_id}`, style: 'width:100%;max-width:320px;aspect-ratio:3/4;object-fit:cover;border-radius:14px;display:block;margin-top:8px' })
      : el('small', { class: 'v2sub', style: 'display:block;margin-top:8px' }, 'No card photo to show.'),
    el('div', { class: 'v2acts' }, ...GC_BUTTONS.map((b) => {
      const x = el('button', { type: 'button', class: `v2btn ${b.cls}`, id: `gc-${b.pick}-${c.user_id}`, style: 'min-height:44px;flex:1' }, b.label);
      x.onclick = () => void pick(b.pick)(); btns.push(x); return x;
    })),
    el('small', { class: 'v2sub', style: 'display:block;margin-top:6px' }, 'Used only for the People tab Women / Men filter. Never shown on their card. If they set their own gender later, theirs wins.'),
    status);
}

/** the block in Needs you; hidden when nothing waits. onCount: cards waiting (Needs you badge). */
export function genderCaseSection(onCount?: (n: number) => void): HTMLElement {
  const box = el('section', { id: 'v2GenderCases', class: 'gc-sec', hidden: true });
  let list: GenderCase[] = [];
  const paint = () => {
    onCount?.(list.length);
    box.hidden = !list.length;
    if (!list.length) { box.replaceChildren(); return; }
    box.replaceChildren(
      el('h2', { class: 'v2h', id: 'gcTitle', style: 'font-size:17px;margin:14px 2px 6px' }, gcTitle(list.length)),
      ...list.map((c) => card(c, (id) => { list = list.filter((x) => x.user_id !== id); paint(); })));
  };
  void (async () => {
    const got = await rpc<GenderCase[]>('kr8_admin_gender_cases').catch(() => null);
    list = Array.isArray(got) ? got : [];
    await loadPhotos(list.map((c) => c.user_id));
    paint();
  })();
  return box;
}
