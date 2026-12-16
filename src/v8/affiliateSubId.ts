// m288 partner-link tracking helper (decision 148: no cashback; bookings with this sub ID earn the inviter Rings, m294). One sub ID per member on every outbound partner link.
// Travelpayouts short links (tpk.mx, tp.st) take  ?sub_id=<value>  appended to the link, e.g. https://tp.st/AdKNGJFN?sub_id=kr123
// (Travelpayouts help centre: "How to dynamically change SubID in short affiliate links"). Value = "kr<member no>" (letters and digits only);
// visitors without a card keep the old "kring_app". TAGTHAi has no sub_id, so the same value rides in utm_term.
export function subIdFor(memberNo?: number | null): string { return memberNo && memberNo > 0 ? `kr${Math.floor(memberNo)}` : 'kring_app'; }
export function withSubId(url: string, sub: string): string {
  try {
    const u = new URL(url);
    if (/(^|\.)tpk\.mx$|(^|\.)tp\.st$|(^|\.)tp\.media$/.test(u.hostname)) u.searchParams.set('sub_id', sub);   // 5 Dec: tp.media product deep links too
    else if (/(^|\.)tagthai\.com$/.test(u.hostname)) u.searchParams.set('utm_term', sub);
    else return url;
    return u.toString();
  } catch { return url; }
}
