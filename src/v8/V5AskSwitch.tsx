/** Feed top: the text switch "Reels · Ask BKK" (final.html variant A). Small and eager; the Ask BKK screen itself loads on first tap.
 *  Revamp 7 Dec: with the switch on, a 3rd tab "Soi" (Thai ซอย) sits after Ask BKK. */
import React from 'react';
import './askThai.css';

export type FeedMode = 'reels' | 'ask' | 'soi';

/** The text switch on top of the Feed (final.html variant A): Reels · Ask BKK (· Soi). */
export const AskSwitch: React.FC<{ L: (en: string) => string; mode: FeedMode; onMode: (m: FeedMode) => void; dot?: boolean; soi?: boolean; soiDot?: boolean }> = ({ L, mode, onMode, dot, soi, soiDot }) => (
  <div className={`at-sw${soi ? ' three' : ''}`} role="tablist" aria-label={L('Feed')}>
    <button type="button" role="tab" aria-selected={mode === 'reels'} className={mode === 'reels' ? 'on' : ''} onClick={() => onMode('reels')}>{L('Reels')}</button>
    <button type="button" role="tab" aria-selected={mode === 'ask'} className={mode === 'ask' ? 'on' : ''} onClick={() => onMode('ask')}>
      {L('Ask BKK')}{dot && mode !== 'ask' && <i className="at-dot" aria-hidden="true" />}
    </button>
    {soi ? (
      <button type="button" role="tab" id="atSoi" aria-selected={mode === 'soi'} className={mode === 'soi' ? 'on' : ''} onClick={() => onMode('soi')}>
        {L('Soi')}{soiDot && mode !== 'soi' && <i className="at-dot" aria-hidden="true" />}
      </button>
    ) : null}
  </div>
);
