/** 29 Nov hotfix (founder): one light line on top of the weekly board, Rewards and Daily tasks while rules v3 is prepared. One language at a time. */
import './rulesNotice.css';
import { V5_L } from './v5Strings';

export const RULES_NOTICE_KEY = '✨ New rules & prizes are being updated — coming soon';

export function RulesNotice({ lang, id }: { lang: string; id?: string }) {
  const text = V5_L[lang]?.[RULES_NOTICE_KEY] || RULES_NOTICE_KEY;
  return <div className="kr-rnote-w"><p className="kr-rnote" id={id} lang={lang === 'th' ? 'th' : undefined} role="status">{text}</p></div>;
}
