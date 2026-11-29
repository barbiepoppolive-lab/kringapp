import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';

vi.mock('./v5Kx', () => ({ kxSetGender: vi.fn(async (g: string) => ({ gender: g, show_gender: false })) }));
vi.mock('./v5Live', () => ({ v5SetOpenTo: vi.fn(async (k: string[]) => k) }));
import { cardOpenTo, cleanOpenTo, needsPeopleAsk, peopleAskSeen, PeopleAskSheet, OPEN_TO_LABEL } from './V5OpenTo';
import { kxSetGender } from './v5Kx';
import { v5SetOpenTo } from './v5Live';

const BANNED = /\b(dating|date|meet|match|hookup|partner)\b/i;

describe('People tab Variant B: Open to', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
  it('keeps only known keys in a fixed order; the card tag leads with Open to more', () => {
    expect(cleanOpenTo(['more', 'x', 'friends'])).toEqual(['friends', 'more']);
    expect(cardOpenTo(['chat', 'more'])).toBe('more');
    expect(cardOpenTo(['chat'])).toBe('chat');
    expect(cardOpenTo(null)).toBeNull();
  });
  it('never uses the banned words', () => {
    for (const v of Object.values(OPEN_TO_LABEL)) for (const w of v) expect(BANNED.test(w)).toBe(false);
  });
  it('asks only when gender or Open to is missing', () => {
    expect(needsPeopleAsk({ gender: 'female', open_to: ['friends'] })).toBe(false);
    expect(needsPeopleAsk({ gender: 'female', open_to: null })).toBe(true);
    expect(needsPeopleAsk({ gender: null, open_to: ['chat'] })).toBe(true);
  });
  it('Save sends gender (when missing) and Open to, then never asks again on this phone', async () => {
    const onSaved = vi.fn();
    render(<PeopleAskSheet L={(s) => s} uid="u1" card={{ gender: null, open_to: null }} toast={() => {}} onSaved={onSaved} onClose={() => {}} />);
    const save = document.getElementById('pplAskSave') as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.click(document.querySelector('[data-gender="female"]')!);
    fireEvent.click(document.querySelector('[data-open="more"]')!);
    fireEvent.click(document.querySelector('[data-open="friends"]')!);
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(kxSetGender).toHaveBeenCalledWith('female', false);
    expect(v5SetOpenTo).toHaveBeenCalledWith(['friends', 'more']);
    expect(peopleAskSeen('u1')).toBe(true);
  });
  it('Later closes and is remembered; a member with gender only sees Open to', () => {
    const onClose = vi.fn();
    render(<PeopleAskSheet L={(s) => s} uid="u2" card={{ gender: 'male', open_to: null }} toast={() => {}} onSaved={() => {}} onClose={onClose} />);
    expect(document.querySelector('[data-gender]')).toBeNull();
    fireEvent.click(document.getElementById('pplAskLater')!);
    expect(onClose).toHaveBeenCalled();
    expect(peopleAskSeen('u2')).toBe(true);
    expect(kxSetGender).not.toHaveBeenCalled();
  });
});
