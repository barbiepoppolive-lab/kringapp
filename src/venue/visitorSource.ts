/**
 * Admin visitors (8 Dec 2026): plain-English SOURCE and COUNTRY for each new visitor. Pure, tested in visitorSource.test.ts. English only.
 * A visitor's source = the link code they came in with (?ref=…) first, then the site that sent them (the referrer), else "Direct / unknown".
 */
import { flag } from './growthLogic';

export interface VisitorRow { sid: string; at: string; country: string | null; pages: number; ref: string | null; path: string | null; referrer: string | null }
export interface Source { label: string; /** the site the visitor came through when the link code names a person or campaign */ via: string | null; key: string }

const DIRECT: Source = { label: 'Direct / unknown', via: null, key: 'direct' };

/** referrer (a host or a full address) → a site name, or null when it says nothing (own site, empty, Google sign-in page) */
export function referrerName(referrer: string | null | undefined): string | null {
  const raw = (referrer || '').trim().toLowerCase();
  if (!raw) return null;
  const h = raw.replace(/^[a-z-]+:\/\//, '').replace(/[/:?#].*$/, '').replace(/^www\./, '');
  if (!h || /(^|\.)kringapp\.(com|co)$/.test(h) || /\.pages\.dev$/.test(h) || h === 'localhost') return null;
  if (h === 'accounts.google.com') return null;                               // the Google sign-in page, not a search
  if (/(^|\.)instagram\.com$/.test(h)) return 'Instagram';
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me|fbcdn\.net)$/.test(h) || h === 'm.me') return 'Facebook';
  if (/(^|\.)tiktok\.com$/.test(h)) return 'TikTok';
  if (/(^|\.)google\.[a-z.]+$/.test(h) || h === 'googleadservices.com') return 'Google search';
  if (/(^|\.)line\.me$/.test(h) || /(^|\.)line\.naver\.jp$/.test(h) || h === 'jp.naver.line.android') return 'LINE';
  if (h === 't.co' || /(^|\.)(twitter|x)\.com$/.test(h)) return 'X (Twitter)';
  if (/(^|\.)bing\.com$/.test(h)) return 'Bing search';
  if (/(^|\.)duckduckgo\.com$/.test(h)) return 'DuckDuckGo search';
  if (/(^|\.)yahoo\.[a-z.]+$/.test(h)) return 'Yahoo search';
  if (/(^|\.)(chatgpt\.com|openai\.com)$/.test(h)) return 'ChatGPT';
  if (/(^|\.)(gemini\.google\.com|perplexity\.ai|claude\.ai|copilot\.microsoft\.com)$/.test(h)) return 'AI answer';
  if (/(^|\.)youtube\.com$|^youtu\.be$/.test(h)) return 'YouTube';
  if (/(^|\.)(reddit\.com|pinterest\.[a-z.]+|t\.me|telegram\.org|whatsapp\.com|wa\.me)$/.test(h)) return h.split('.').slice(-2, -1)[0].replace(/^./, (c) => c.toUpperCase());
  return h;                                                                   // any other site: its address, e.g. "blog.example.com"
}

/** a link code (?ref=…) → a name, or null when the code is empty */
export function refName(ref: string | null | undefined): { label: string; key: string } | null {
  const r = (ref || '').trim().toLowerCase();
  if (!r) return null;
  let m: RegExpMatchArray | null;
  if ((m = r.match(/^k0*(\d{1,7})$/))) return { label: `Invite from member #${Number(m[1])}`, key: `invite:${Number(m[1])}` };
  if (/^pich/.test(r)) return { label: "Pich's link", key: 'pich' };
  if (/^nattham/.test(r)) return { label: "Nattham's link", key: 'nattham' };
  if (/^otop/.test(r)) return { label: "Otop's link", key: 'otop' };
  if (/^(ttads?|tiktok[-_]?ads?|tt[-_]ad)/.test(r)) return { label: 'TikTok ad', key: 'ttads' };
  if (/^(fbads?|metaads?|facebook[-_]?ads?)/.test(r)) return { label: 'Facebook ad', key: 'fbads' };
  if (/^(igads?|instagram[-_]?ads?)/.test(r)) return { label: 'Instagram ad', key: 'igads' };
  if (/^(ig|insta|instagram)([-_].*)?$/.test(r)) return { label: 'Instagram', key: 'ig' };
  if (/^(tiktok|tt)([-_].*)?$/.test(r)) return { label: 'TikTok', key: 'tiktok' };
  if (/^(fb|facebook)([-_].*)?$/.test(r)) return { label: 'Facebook', key: 'fb' };
  if (/^line([-_].*)?$/.test(r)) return { label: 'LINE', key: 'line' };
  if (/^pwa/.test(r)) return { label: 'Installed app', key: 'app' };
  if (/^ask[-_]/.test(r)) return { label: 'Ask BKK page', key: 'ask' };
  if (/^seo[-_]/.test(r)) return { label: 'Kring article (Google)', key: 'seo' };
  if ((m = r.match(/^host[-_]?(\d+)$/))) return { label: `Host link #${m[1]}`, key: 'host' };
  if (/^b2b[-_]/.test(r)) return { label: 'Venue outreach link', key: 'b2b' };
  return { label: `Link "${r.slice(0, 40)}"`, key: `ref:${r.slice(0, 40)}` };
}

export function visitorSource(ref: string | null | undefined, referrer: string | null | undefined): Source {
  const site = referrerName(referrer);
  const code = refName(ref);
  if (code) {
    // a code that already names a site ("Instagram") needs no "via"; a person / campaign shows where the click came from
    const same = site && code.label.toLowerCase().startsWith(site.toLowerCase().split(' ')[0]);
    return { label: code.label, via: site && !same ? site : null, key: code.key };
  }
  if (site) return { label: site, via: null, key: `site:${site.toLowerCase()}` };
  return DIRECT;
}

let regionNames: Intl.DisplayNames | null | undefined;
/** "TH" → "Thailand" (the whole world, not a short list); unknown → "Unknown country" */
export function countryFull(code: string | null | undefined): string {
  const c = (code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c) || c === 'XX' || c === 'T1') return 'Unknown country';
  if (regionNames === undefined) { try { regionNames = new Intl.DisplayNames(['en'], { type: 'region' }); } catch { regionNames = null; } }
  try { return regionNames?.of(c) || c; } catch { return c; }
}
/** "🇹🇭 Thailand" */
export function countryLabel(code: string | null | undefined): string {
  const f = flag(code || null);
  return `${f || '🌐'} ${countryFull(code)}`;
}

export interface Tally { label: string; n: number; code?: string }
/** counts by source and by country, biggest first (ties by name) */
export function summarizeVisitors(rows: VisitorRow[]): { bySource: Tally[]; byCountry: Tally[] } {
  const s = new Map<string, Tally>(); const c = new Map<string, Tally>();
  for (const r of rows) {
    const src = visitorSource(r.ref, r.referrer);
    s.set(src.key, { label: src.label, n: (s.get(src.key)?.n || 0) + 1 });
    const code = /^[A-Za-z]{2}$/.test(r.country || '') ? r.country!.toUpperCase() : '??';
    c.set(code, { label: countryLabel(code === '??' ? null : code), code, n: (c.get(code)?.n || 0) + 1 });
  }
  const sort = (m: Map<string, Tally>) => [...m.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  return { bySource: sort(s), byCountry: sort(c) };
}
