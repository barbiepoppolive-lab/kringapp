/**
 * 15 Dec: Treasure partner taps. When a member or visitor opens a partner link (Klook, 12Go, Airalo, ...), one row goes to
 * kr8_treasure_tap (m423). Fire-and-forget: never blocks or delays the link (the <a> opens on its own), every failure is ignored.
 * Sent with keepalive so it still lands when the browser switches to the partner tab. Test world / admin "view as" send nothing.
 */
import { v5RpcKeepalive } from './v5Live';
import { testWorldActive } from './testWorld';
import { kr8DeviceId } from './deviceId';

type Send = (fn: string, args: Record<string, unknown>) => Promise<unknown>;
const cap = (s: unknown, n: number) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);

export function treasureTap(product: string, partner: string, source: string, send: Send = v5RpcKeepalive): void {
  try {
    if (testWorldActive()) return;
    const p = cap(product, 64);
    if (!p) return;
    void Promise.resolve().then(() => send('kr8_treasure_tap', { p_product: p, p_partner: cap(partner, 40), p_source: cap(source, 24), p_did: kr8DeviceId() || null })).catch(() => undefined);
  } catch { /* never in the way of the link */ }
}
