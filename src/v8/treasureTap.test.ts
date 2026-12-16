import { describe, expect, it, vi } from 'vitest';
vi.mock('./v5Live', () => ({ v5RpcKeepalive: vi.fn(() => Promise.resolve()) }));
vi.mock('./deviceId', () => ({ kr8DeviceId: () => 'abcd1234abcd1234-did' }));
vi.mock('./testWorld', () => ({ testWorldActive: vi.fn(() => false) }));
import { treasureTap } from './treasureTap';
import { testWorldActive } from './testWorld';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('15 Dec Treasure partner taps', () => {
  it('sends one bounded kr8_treasure_tap row, after the click (never before the link opens)', async () => {
    const send = vi.fn(() => Promise.resolve());
    treasureTap('klook-safari-world', 'Klook', 'buy', send);
    expect(send).not.toHaveBeenCalled();   // deferred: the <a> navigation is never held up
    await flush();
    expect(send).toHaveBeenCalledWith('kr8_treasure_tap', { p_product: 'klook-safari-world', p_partner: 'Klook', p_source: 'buy', p_did: 'abcd1234abcd1234-did' });
  });
  it('caps lengths and strips control characters', async () => {
    const send = vi.fn(() => Promise.resolve());
    treasureTap('x'.repeat(200) + '\n', 'P'.repeat(99), 's'.repeat(99), send);
    await flush();
    const a = (send.mock.calls[0] as unknown[])[1] as Record<string, string>;
    expect(a.p_product).toHaveLength(64); expect(a.p_partner).toHaveLength(40); expect(a.p_source).toHaveLength(24);
  });
  it('a failing or throwing sender never surfaces, and an empty product or the test world sends nothing', async () => {
    const bad = vi.fn(() => Promise.reject(new Error('offline')));
    expect(() => treasureTap('airalo-th', 'Airalo', 'wallet', bad)).not.toThrow();
    const thrower = vi.fn(() => { throw new Error('boom'); });
    expect(() => treasureTap('airalo-th', 'Airalo', 'wallet', thrower)).not.toThrow();
    await flush();
    const s2 = vi.fn(() => Promise.resolve());
    treasureTap('', 'Airalo', 'wallet', s2);
    vi.mocked(testWorldActive).mockReturnValueOnce(true);
    treasureTap('airalo-th', 'Airalo', 'wallet', s2);
    await flush();
    expect(s2).not.toHaveBeenCalled();
  });
});
