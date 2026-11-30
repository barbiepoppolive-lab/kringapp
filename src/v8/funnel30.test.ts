import { describe, it, expect } from 'vitest';
import { inAppOf } from './escape';
import { inAppBrowser } from './A2HS';

// 30 Nov funnel test: every in-app browser gets the open-in-browser path; real browsers never do
const UA = {
  safariIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  chromeIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1',
  chromeAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  lemon8IosPlain: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  lemon8IosTagged: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Lemon8/6.1.0',
  lemon8Android: 'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36 BytedanceWebview/d8a21c6 lemon8_6.1.0',
  tiktokIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_35.1.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/th',
  tiktokAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36 trill_350102 BytedanceWebview/d8a21c6',
  igIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 337.0.3.23.54 (iPhone15,2; iOS 17_5; th_TH)',
  igAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36 Instagram 337.0.0.35.102 Android',
  fbIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.40.97;FBBV/607396893]',
  fbAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/470.0.0.40.97;]',
  lineIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.9.0',
  lineAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36 Line/14.9.0',
};
describe('in-app browser detection (funnel test 30 Nov)', () => {
  it('real browsers are never in-app', () => {
    for (const k of ['safariIos', 'chromeIos', 'chromeAndroid'] as const) { expect(inAppOf(UA[k]), k).toBeNull(); expect(inAppBrowser(UA[k]), k).toBeNull(); }
  });
  it('Lemon8, TikTok, IG, FB, LINE on iOS and Android are in-app', () => {
    for (const k of ['lemon8IosPlain', 'lemon8IosTagged', 'lemon8Android', 'tiktokIos', 'tiktokAndroid', 'igIos', 'igAndroid', 'fbIos', 'fbAndroid', 'lineIos', 'lineAndroid'] as const) {
      expect(inAppOf(UA[k]), k).not.toBeNull(); expect(inAppBrowser(UA[k]), k).not.toBeNull();
    }
    expect(inAppOf(UA.lineIos)).toBe('line'); expect(inAppOf(UA.lemon8IosTagged)).toBe('tiktok');
  });
});
