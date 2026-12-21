/**
 * 15 Dec 2026 (women-growth audit): four one-minute, no-face ideas for a member's FIRST Reel, shown on the existing first-Reel
 * nudges (the "Your next step · Post your first Reel" card on Me and the first-Reel sheet). Not a new screen.
 * A tap opens the usual composer with the idea already in the caption (the member can edit or delete it).
 * One language at a time: Thai mode = Thai only, every other language = English only. No ปลดล็อก / ลุ้น, no Rings promise.
 */
import { tx } from './tx';
import './firstIdeas.css';

export type FirstIdeaId = 'window' | 'coffee' | 'ootd' | 'colour';
export const FIRST_IDEAS: { id: FirstIdeaId; th: string; en: string }[] = [
  { id: 'window', th: 'วิวจากหน้าต่างฉันตอนนี้', en: 'The view from my window right now' },
  { id: 'coffee', th: 'แก้วกาแฟวันนี้ + 1 คำ', en: 'Today’s coffee + one word' },
  { id: 'ootd', th: 'OOTD จากคอลงมา', en: 'Outfit from the neck down' },
  { id: 'colour', th: 'สีมงคลวันนี้ของฉัน', en: 'My lucky colour today' },
];
export const FIRST_IDEAS_HEAD = { th: 'ไม่ต้องโชว์หน้า · ไอเดีย 1 นาที', en: 'No face needed · 1-minute ideas' };

/** the idea's text in the app language (Thai mode → Thai, anything else → English) */
export const firstIdeaText = (id: FirstIdeaId, lang?: string): string => {
  const i = FIRST_IDEAS.find((x) => x.id === id);
  if (!i) return '';
  return lang === 'th' ? i.th : tx(i.en);
};

export function FirstIdeas(props: { lang?: string; onPick: (text: string, id: FirstIdeaId) => void }) {
  const th = props.lang === 'th';
  return (
    <div className="fi" id="firstIdeas" data-one={th ? 'th' : 'en'}>
      <div className="fi-h">{th ? FIRST_IDEAS_HEAD.th : tx(FIRST_IDEAS_HEAD.en)}</div>
      <div className="fi-row" role="list">
        {FIRST_IDEAS.map((i) => (
          <button type="button" role="listitem" key={i.id} className="fi-c" data-idea={i.id}
            onClick={(e) => { e.stopPropagation(); props.onPick(th ? i.th : tx(i.en), i.id); }}>
            {th ? i.th : tx(i.en)}
          </button>
        ))}
      </div>
    </div>
  );
}
