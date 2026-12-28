import { locate } from '../address/census';
import { electionIsOver, todayEastern } from '../next-election';
import { nextVote } from '../next-vote';
import { SITE_URL } from '../share';
import type { Ballot } from '../types';
import { BallotLookupError, lookupGoogleCivic } from './google-civic';
import { contestsForDivisions } from './positions';
import { SAMPLE_BALLOT } from './sample';

export { BallotLookupError } from './google-civic';

/** States whose whole ballot we research. Elsewhere, only federal races (U.S. Senate and House). */
export const COVERED_STATES = (process.env.COVERED_STATES || 'CA').split(',').map((s) => s.trim().toUpperCase());

const ELECTION = { electionName: 'General Election', electionDate: process.env.ELECTION_DATE || SAMPLE_BALLOT.electionDate };
const NEXT_ELECTIONS = `${SITE_URL}/elections/2027`;

/**
 * 1. Find the voter's districts (U.S. Census, free).
 * 2. Official contests and candidates from Google Civic, once published.
 * 3. Otherwise, the races volunteers have researched for those districts.
 * 4. Otherwise, the sample ballot, with the voter's real districts shown.
 */
export async function getBallot(address: string): Promise<Ballot> {
  if (address.trim().toLowerCase() === 'sample') {
    return { ...SAMPLE_BALLOT, electionPassed: electionIsOver(SAMPLE_BALLOT.electionDate, todayEastern()), nextElections: NEXT_ELECTIONS };
  }
  const ballot = await findBallot(address);
  return {
    ...ballot,
    electionPassed: electionIsOver(ballot.electionDate, todayEastern()),
    nextElections: NEXT_ELECTIONS,
    nextVote: nextVote(ballot.districts ?? []),
  };
}

async function findBallot(address: string): Promise<Ballot> {
  const loc = await locate(address).catch((e) => {
    console.error('census lookup failed', e);
    return undefined;
  });
  if (loc === null) {
    throw new BallotLookupError('We couldn’t find that address. Pick it from the suggestions, or check the street number and ZIP code.');
  }
  const districts = loc?.districts ?? [];
  const place = districts.find((d) => d.key.includes('/place-'))?.label ?? loc?.state ?? '';
  if (loc && !COVERED_STATES.includes(loc.state)) {
    const stateName = districts.find((d) => d.key.endsWith('/state'))?.label ?? loc.state;
    const federal = await contestsForDivisions(districts.map((d) => d.key), { level: 'federal' });
    if (federal.length) {
      return {
        ...ELECTION,
        place,
        sample: false,
        districts,
        contests: federal,
        partial: true,
        notice: `Plain Ballot covers every race in California, plus U.S. House and Senate races in all 50 states. Your state and local races in ${stateName} aren’t covered, so check your official sample ballot for the rest.`,
      };
    }
    return {
      ...SAMPLE_BALLOT,
      districts,
      needsResearch: true,
      notice: `Plain Ballot covers every race in California, plus U.S. House and Senate races in all 50 states. ${stateName}’s races aren’t researched yet, so here’s a sample ballot with fictional candidates for now.`,
    };
  }
  // Our researched races come first. Google's official ballot data has returned stale
  // or partial contests (on Oct 24 it listed three 2006 California measures and no
  // candidates), so it only fills in when we have nothing researched for the address.
  const researched = loc ? await contestsForDivisions(districts.map((d) => d.key)) : [];
  if (researched.length) {
    return { ...ELECTION, place, sample: false, districts, contests: researched };
  }

  const key = process.env.GOOGLE_CIVIC_API_KEY;
  if (key) {
    const live = await lookupGoogleCivic(loc?.matchedAddress ?? address, key).catch((e) => {
      if (!(e instanceof BallotLookupError)) console.error('civic lookup failed', e);
      return null;
    });
    // Only use it when it lists actual candidates or choices.
    if (live?.contests.some((c) => c.choices.length)) return { ...live, districts };
  }

  // The district lookup (U.S. Census) failed, not the address: say so, instead of
  // implying the address was found and nothing is researched.
  if (!loc) {
    throw new BallotLookupError('We couldn’t look up your districts right now. The U.S. Census address service we use isn’t responding. Please try again in a few minutes.', true);
  }

  return {
    ...SAMPLE_BALLOT,
    districts,
    needsResearch: true,
    notice: 'We found your districts, but none of your races are researched yet and the official candidate list isn’t published. Here’s a sample ballot until then.',
  };
}
