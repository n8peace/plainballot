import { describe, expect, it, vi } from 'vitest';

// The Census district lookup is down: the voter should get a clear "try again" message,
// not a sample ballot that claims their districts were found.
vi.mock('../lib/address/census', () => ({ locate: vi.fn(async () => { throw new Error('502 Bad Gateway'); }) }));

describe('ballot lookup when the district service is down', () => {
  it('marks the returned election and points to the next dates even for a sample', async () => {
    const { getBallot } = await import('../lib/ballot');
    const ballot = await getBallot('sample');
    expect(ballot.electionPassed).toBe(true);
    expect(ballot.nextElections).toBe('https://plainballot.com/elections/2027');
  });

  it('asks the voter to try again instead of showing a misleading sample', async () => {
    const { getBallot, BallotLookupError } = await import('../lib/ballot');
    await expect(getBallot('600 Dexter Ave, Montgomery, AL 36104')).rejects.toBeInstanceOf(BallotLookupError);
    await expect(getBallot('600 Dexter Ave, Montgomery, AL 36104')).rejects.toHaveProperty('retryable', true);
    await expect(getBallot('600 Dexter Ave, Montgomery, AL 36104')).rejects.toThrow(/try again/);
  });
});
