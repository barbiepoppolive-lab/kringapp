/**
 * 15 Dec 2026 (Thai tester: 5 tips + the daily-photo sheet + the check-in sheet before her first Reel = 7 interruptions).
 * ONE tip or sheet per app open for a member. The first popup that is ready takes the one slot of this open; every other popup that
 * opens by itself simply does not show now. Nothing is deleted: a popup that did not show is not marked as seen, so it comes on a later
 * open. Popups a member asks for (a tap) never use this gate. Module memory: a new page load / app open starts with a free slot.
 */
let holder: string | null = null;

/** take the slot for `id` (true), or true again if `id` already holds it; false while another popup holds it */
export function takeOpenSlot(id: string): boolean {
  if (holder === null) holder = id;
  return holder === id;
}
/** may `id` show without taking the slot yet? (free, or already its own) */
export const openSlotFree = (id?: string): boolean => holder === null || (id !== undefined && holder === id);
/** who holds this open's slot (null = nobody yet) */
export const openSlotHolder = (): string | null => holder;
/** tests only */
export const _resetOpenSlot = (): void => { holder = null; };
