import { beforeEach, describe, expect, it, vi } from 'vitest';
const log = vi.fn(() => Promise.resolve());
vi.mock('./v5Live', () => ({ v5LogClient: (...a: unknown[]) => log(...(a as [])) }));
import { featureOnce, featureOnceReset, msgKindOf } from './featureLog';

describe('featureOnce (audit release 1: counting)', () => {
  beforeEach(() => { log.mockClear(); featureOnceReset(); });
  it('sends one row the first time a code opens in a visit', () => {
    featureOnce('tab_feed'); featureOnce('tab_feed'); featureOnce('tab_me');
    expect(log.mock.calls).toEqual([['feature_open', 'tab_feed', undefined], ['feature_open', 'tab_me', undefined]]);
  });
  it('counts each Treasure offer once, by its id', () => {
    featureOnce('offer_view', 'cruise-meridian'); featureOnce('offer_view', 'cruise-meridian'); featureOnce('offer_view', 'skywalk-day');
    expect(log).toHaveBeenCalledTimes(2);
    expect(log.mock.calls[1]).toEqual(['feature_open', 'offer_view', 'skywalk-day']);
  });
  it('drops a code the server would refuse', () => {
    featureOnce('Tab Feed'); featureOnce('x'); featureOnce('a_code_that_is_far_too_long_here');
    expect(log).not.toHaveBeenCalled();
  });
  it('never throws when the log fails', () => {
    log.mockImplementationOnce(() => { throw new Error('down'); });
    expect(() => featureOnce('tab_people')).not.toThrow();
  });
  it('reads the message kind from ?n=, letters and _ only', () => {
    expect(msgKindOf('?tab=me&n=comeback')).toBe('comeback');
    expect(msgKindOf('?n=vote_result')).toBe('vote_result');
    expect(msgKindOf('?n=<script>')).toBeNull();
    expect(msgKindOf('?tab=me')).toBeNull();
  });
});
