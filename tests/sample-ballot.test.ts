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
      text: 'Next up: Special Election for At-Large Member of the D.C. Council on Tuesday, April 6, 2027.',
      href: '/elections/2027',
      linkText: 'See 2027 elections',
    });
  });
});
