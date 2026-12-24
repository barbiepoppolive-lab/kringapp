// 4 Dec: Back closes the newest layer first, then nothing is left (the app then goes to the Feed / asks before exiting)
import { describe, expect, it, beforeEach } from 'vitest';
import { _resetBackStack, closeTop, openLayers, pushLayer } from './backStack';

const tick = () => new Promise((r) => setTimeout(r, 30));

describe('backStack', () => {
  beforeEach(() => { _resetBackStack(); history.replaceState(null, '', '/app/'); });
  it('closes the newest layer first, sheet over player and player over sheet', () => {
    const closed: string[] = [];
    pushLayer(() => closed.push('player'));
    pushLayer(() => closed.push('comments-sheet'));
    expect(openLayers()).toBe(2);
    expect(closeTop()).toBe(true);
    expect(closeTop()).toBe(true);
    expect(closeTop()).toBe(false);
    expect(closed).toEqual(['comments-sheet', 'player']);
  });
  it('a layer closed by its own ✕ is gone from the stack', () => {
    const closed: string[] = [];
    const remove = pushLayer(() => closed.push('x'));
    remove();
    expect(openLayers()).toBe(0);
    expect(closeTop()).toBe(false);
    expect(closed).toEqual([]);
  });
  it('browser Back (popstate) closes the player opened on top of the tab', async () => {
    const closed: string[] = [];
    pushLayer(() => closed.push('player'));
    await tick();
    expect((history.state as { kr8?: string }).kr8).toBe('layer');
    history.back();
    await tick();
    expect(closed).toEqual(['player']);
    expect(openLayers()).toBe(0);
  });
  it('one screen closing while another opens keeps exactly one step (Back must not leave the app)', async () => {
    const closed: string[] = [];
    const a = pushLayer(() => closed.push('a'));
    await tick();
    a();
    pushLayer(() => closed.push('b'));
    await tick();
    expect((history.state as { d?: number }).d).toBe(1);
    history.back();
    await tick();
    expect(closed).toEqual(['b']);
  });
  it('open and close in the same moment leaves no step, and Forward does not reopen or break', async () => {
    const closed: string[] = [];
    pushLayer(() => closed.push('quick'))();
    await tick();
    expect(history.state).toBeNull();
    pushLayer(() => closed.push('x'));
    await tick();
    history.back();
    await tick();
    history.forward();
    await tick();
    await tick();
    expect(history.state).toBeNull();
    expect(closed).toEqual(['x']);
  });
  it('double Back closes two layers one by one', async () => {
    const closed: string[] = [];
    pushLayer(() => closed.push('under'));
    pushLayer(() => closed.push('over'));
    await tick();
    history.back();
    await tick();
    history.back();
    await tick();
    expect(closed).toEqual(['over', 'under']);
  });
});
