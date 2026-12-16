import { describe, expect, it } from 'vitest';
import { countryFull, countryLabel, referrerName, summarizeVisitors, visitorSource, type VisitorRow } from './visitorSource';

describe('visitorSource', () => {
  it('link codes become names', () => {
    expect(visitorSource('pich', null).label).toBe("Pich's link");
    expect(visitorSource('pich-x2', null).label).toBe("Pich's link");
    expect(visitorSource('nattham-01', null).label).toBe("Nattham's link");
    expect(visitorSource('ttads', null).label).toBe('TikTok ad');
    expect(visitorSource('ig', null).label).toBe('Instagram');
    expect(visitorSource('tiktok', null).label).toBe('TikTok');
    expect(visitorSource('fb', null).label).toBe('Facebook');
    expect(visitorSource('k00019', null).label).toBe('Invite from member #19');
    expect(visitorSource('pwa-install', null).label).toBe('Installed app');
    expect(visitorSource('seo_rainy-season-bangkok', null).label).toBe('Kring article (Google)');
    expect(visitorSource('weird-code', null).label).toBe('Link "weird-code"');
  });
  it('referrer hosts become names', () => {
    for (const [h, n] of [['instagram.com', 'Instagram'], ['l.instagram.com', 'Instagram'], ['facebook.com', 'Facebook'], ['m.facebook.com', 'Facebook'], ['lm.facebook.com', 'Facebook'],
      ['l.facebook.com', 'Facebook'], ['tiktok.com', 'TikTok'], ['www.google.com', 'Google search'], ['google.co.th', 'Google search'], ['line.me', 'LINE'],
      ['jp.naver.line.android', 'LINE'], ['t.co', 'X (Twitter)'], ['https://www.bing.com/search?q=x', 'Bing search']]) expect(referrerName(h)).toBe(n);
    expect(referrerName('blog.example.com')).toBe('blog.example.com');
  });
  it('own site, sign-in page and empty say nothing', () => {
    for (const h of [null, '', 'kringapp.com', 'www.kringapp.com', 'accounts.google.com', 'kring-funnel-test.pages.dev']) expect(referrerName(h)).toBeNull();
    expect(visitorSource(null, 'kringapp.com')).toMatchObject({ label: 'Direct / unknown', key: 'direct' });
    expect(visitorSource('', 'accounts.google.com').label).toBe('Direct / unknown');
  });
  it('code wins, the referrer shows as "via" only when it adds something', () => {
    expect(visitorSource('pich', 'l.instagram.com')).toMatchObject({ label: "Pich's link", via: 'Instagram' });
    expect(visitorSource('ig', 'l.instagram.com')).toMatchObject({ label: 'Instagram', via: null });
    expect(visitorSource(null, 'm.facebook.com')).toMatchObject({ label: 'Facebook', via: null });
    expect(visitorSource('ttads', 'tiktok.com')).toMatchObject({ label: 'TikTok ad', via: null });
  });
});
describe('countries', () => {
  it('flag + English name, any country', () => {
    expect(countryLabel('TH')).toBe('🇹🇭 Thailand');
    expect(countryLabel('sg')).toBe('🇸🇬 Singapore');
    expect(countryFull('BR')).toBe('Brazil');
    expect(countryLabel(null)).toBe('🌐 Unknown country');
    expect(countryFull('XX')).toBe('Unknown country');
  });
});
describe('summarizeVisitors', () => {
  const R = (o: Partial<VisitorRow>): VisitorRow => ({ sid: 'x', at: '2026-12-08T01:00:00Z', country: 'TH', pages: 2, ref: null, path: '/', referrer: null, ...o });
  it('counts by source and country, biggest first', () => {
    const s = summarizeVisitors([R({ referrer: 'm.facebook.com' }), R({ referrer: 'facebook.com' }), R({ ref: 'pich', country: 'IN' }), R({ country: null })]);
    expect(s.bySource.map((x) => [x.label, x.n])).toEqual([['Facebook', 2], ['Direct / unknown', 1], ["Pich's link", 1]]);
    expect(s.byCountry[0]).toMatchObject({ code: 'TH', n: 2 });
    expect(s.byCountry.map((x) => x.n)).toEqual([2, 1, 1]);
    expect(s.byCountry.find((x) => x.code === '??')?.label).toBe('🌐 Unknown country');
  });
});
