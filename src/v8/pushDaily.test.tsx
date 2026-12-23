import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('./v5Live', async (orig) => ({ ...(await orig<Record<string, unknown>>()), v5LogClient: vi.fn() }));
vi.mock('./revamp7', async (orig) => ({ ...(await orig<Record<string, unknown>>()), rv7On: () => true }));
vi.mock('./push', async (orig) => ({ ...(await orig<Record<string, unknown>>()), pushState: async () => 'off' }));
import { PushOptInHost, pushDailyAsk } from './V5PushOptIn';

afterEach(() => { cleanup(); vi.useRealTimers(); });
it('the first vote or flip of a session opens the ask in Mango’s words, with the same two buttons; the second does not', async () => {
  vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear();
  const r = render(<PushOptInHost lang="en" blocked={false} toast={() => undefined} />);
  pushDailyAsk();
  await act(async () => { await vi.advanceTimersByTimeAsync(2500); });
  expect(r.container.querySelector('#kpoH')?.textContent).toBe('Want tomorrow’s at the same time?');
  expect(r.container.textContent).toContain('Turn on notifications'); expect(r.container.textContent).toContain('Later');
  expect(r.container.querySelector('.kpo-body')).toBeNull();
  const later = [...r.container.querySelectorAll('button')].filter((b) => b.textContent === 'Later')[0];
  act(() => later.click());
  localStorage.clear();   // even with the back-off cleared, the session flag holds
  pushDailyAsk();
  await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
  expect(r.container.querySelector('#pushOptIn')).toBeNull();
});
