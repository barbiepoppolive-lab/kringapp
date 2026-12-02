/** 2 Dec (founder Go): short public codes that stand for a longer campaign code. ?ref=oc = Otop's OpenChat link (otop_oc):
 *  same tracking, same credit, no inviter name. The server maps it too (DB m279 kr8_ref_alias). */
const REF_ALIAS: Record<string, string> = { oc: 'otop_oc' };
export function refAlias(code: string): string {
  return REF_ALIAS[(code || '').trim().toLowerCase()] || code;
}
