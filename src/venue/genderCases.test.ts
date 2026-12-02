import { describe, expect, it } from 'vitest';
import { GC_BUTTONS, gcTitle, gcWhy } from './genderCases';

describe('Pick gender for People search (m280)', () => {
  it('has Female · Male · Kathoey · Skip, in that order', () => {
    expect(GC_BUTTONS.map((b) => b.label)).toEqual(['Female', 'Male', 'Kathoey', 'Skip']);
  });
  it('titles the block with the count', () => { expect(gcTitle(10)).toBe('Pick gender for People search (10)'); });
  it('says in plain words why the photo check could not decide', () => {
    expect(gcWhy({ why: 'no_photo', guess: null, conf: null, faces: null })).toMatch(/No card photo/);
    expect(gcWhy({ why: 'many_faces', guess: 'male', conf: 99, faces: 3 })).toBe('Photo check found 3 faces on the card photo.');
    expect(gcWhy({ why: 'low_conf', guess: 'female', conf: '70.92', faces: 1 })).toBe('Photo check not sure (guessed Female, 71%). Needs 95% to decide alone.');
    expect(gcWhy({ why: 'no_face', guess: null, conf: null, faces: 0 })).toMatch(/no face/);
  });
});
