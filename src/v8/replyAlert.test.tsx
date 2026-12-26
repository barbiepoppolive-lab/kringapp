import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('./v5Live', async (orig) => ({ ...(await orig<Record<string, unknown>>()), v5LogClient: vi.fn(), v5LineOn: () => true }));
const reach = { member: true, push: false, line: false, line_linked: false, male: false, need: true };
vi.mock('./soiApi', async (orig) => ({ ...(await orig<Record<string, unknown>>()), reachMe: async () => reach }));
vi.mock('./push', async (orig) => ({ ...(await orig<Record<string, unknown>>()), pushState: async () => 'off', pushSupport: () => 'ok', pushConfigured: () => true }));
import { AlertsSheetHost, alertsMoment } from './V7Alerts';
import { parsePushLink } from './push';

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); reach.need = true; vi.stubGlobal('Notification', { permission: 'default' }); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const open = async (lang = 'en') => { const r = render(<AlertsSheetHost lang={lang} uid="u1" toast={() => undefined} />); await wait(50); return r; };

it('asks once after a Thread post, and never again from Thread after "Not now"', async () => {
  const r = await open(); alertsMoment('reply'); await wait(2500);
  expect(r.container.querySelector('#al7H')?.textContent).toBe('Want to know when someone replies?');
  expect(r.container.querySelector('#alertsOn')?.textContent).toBe('Yes, tell me');
  act(() => (r.container.querySelector('.al7-later') as HTMLButtonElement).click());
  expect(r.container.querySelector('#alertsSheet')).toBeNull();
  localStorage.removeItem('kr8_alerts_sheet');   // the next day
  alertsMoment('reply'); await wait(2500); expect(r.container.querySelector('#alertsSheet')).toBeNull();
  alertsMoment('prize'); await wait(2500); expect(r.container.querySelector('#al7H')?.textContent).toBe('Know the moment you win again');
});
it('never asks a member who already gets phone or LINE alerts', async () => {
  reach.need = false; const r = await open(); alertsMoment('reply'); await wait(2500); expect(r.container.querySelector('#alertsSheet')).toBeNull();
});
it('26 Dec: after a first vote or like Mango asks once per phone, in the member language', async () => {
  const r = await open(); alertsMoment('first'); await wait(2000);
  expect(r.container.querySelector('#al7H')?.textContent).toBe('May we tell you when someone replies?');
  expect(r.container.querySelector('#alertsSheet p')?.textContent).toBe('Mango I’ll stop Kaew from writing every hour.');
  expect(localStorage.getItem('kr8_alerts_first')).toBeTruthy();
  r.unmount(); localStorage.removeItem('kr8_alerts_sheet');
  const r2 = await open(); alertsMoment('first'); await wait(2000); expect(r2.container.querySelector('#alertsSheet')).toBeNull();
});
it('speaks Thai in Thai mode', async () => { const r = await open('th'); alertsMoment('reply'); await wait(2500); expect(r.container.querySelector('#al7H')?.textContent).toBe('อยากรู้ไหมเวลามีคนตอบ?'); });
it('a reply alert opens the post or the question', () => {
  const id = 'a2000000-0000-4000-8000-000000000004';
  expect(parsePushLink(`/app/?feed=soi&say=${id}`)).toMatchObject({ say: id, tab: 'feed' }); expect(parsePushLink(`/app/?ask=${id}`)).toMatchObject({ ask: id }); expect(parsePushLink('/app/?feed=soi&say=x')?.say).toBeUndefined();
});
