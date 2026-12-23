import { describe, expect, it } from 'vitest';
import { SAMPLE_BALLOT } from '../lib/ballot/sample';
import { sampleBallotHeader } from '../lib/sample-ballot-header';

describe('sample ballot header', () => {
  it('labels a past election as an example and points to the next election', () => {
    const header = sampleBallotHeader(SAMPLE_BALLOT, '2026-12-06');

    expect(header.label).toBe('Sample ballot');
    expect(header.example).toBe('Example election: Tuesday, November 3, 2026. Fictional candidates.');
    expect(`${header.label} ${header.example}`).not.toContain('General Election');
    expect(header.next).toEqual({
      text: 'Coming up: Special Election for At-Large Member of the D.C. Council on Tuesday, April 6, 2027. Some places vote sooner, so check with your local election office.',
      href: '/elections/2027',
      linkText: 'See 2027 elections',
    });
  });

  it('keeps an upcoming election through its day and removes it the day after', () => {
    for (const today of ['2027-04-05', '2027-04-06']) {
      expect(sampleBallotHeader(SAMPLE_BALLOT, today).next?.text).toContain('Special Election for At-Large Member of the D.C. Council');
    }
    expect(sampleBallotHeader(SAMPLE_BALLOT, '2027-04-07').next?.text).not.toContain('Special Election for At-Large Member of the D.C. Council');
  });
});
