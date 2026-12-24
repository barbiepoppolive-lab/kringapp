/** What someone typed on the new-card steps, kept on this phone across a close or a reload. Cleared when the card is saved and on sign-out. */
import type { PhotoNo } from './gettingIn';

export const CARD_DRAFT_KEY = 'kr8_card_draft';
const PHOTO_MAX = 150_000;   // characters: the card photo is compressed to about 110 KB
export type CardDraft = { uid?: string; step: 1 | 2; name: string; photo: string | null; verdict: 'ok' | 'error' | 'wait' | null; why: PhotoNo };

export function cardDraft(uid?: string): CardDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(CARD_DRAFT_KEY) || 'null') as CardDraft | null;
    if (!d || typeof d.name !== 'string' || (uid && d.uid && d.uid !== uid)) return null;
    return d;
  } catch { return null; }
}
export function saveCardDraft(d: CardDraft): void {
  try {
    if (!d.name && !d.photo) { localStorage.removeItem(CARD_DRAFT_KEY); return; }
    const photo = d.photo && d.photo.length <= PHOTO_MAX ? d.photo : null;
    localStorage.setItem(CARD_DRAFT_KEY, JSON.stringify({ ...d, photo, verdict: photo ? d.verdict : null }));
  } catch { /* private mode or full: nothing is kept */ }
}
export function clearCardDraft(): void { try { localStorage.removeItem(CARD_DRAFT_KEY); } catch { /* private */ } }
