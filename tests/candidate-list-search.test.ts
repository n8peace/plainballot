import { describe, expect, it } from 'vitest';
import { CITY_CANDIDATE_LISTS } from '../lib/city-candidates';
import { CANDIDATE_LIST_PLACES, matchingCandidateLists, requestCandidateListUrl } from '../lib/candidate-list-search';

describe('candidate list search', () => {
  it('has places for every published list', () => {
    expect(Object.keys(CANDIDATE_LIST_PLACES).sort()).toEqual(CITY_CANDIDATE_LISTS.map((list) => list.slug).sort());
    for (const list of CITY_CANDIDATE_LISTS) expect(CANDIDATE_LIST_PLACES[list.slug].places.length).toBeGreaterThan(0);
  });

  it.each([
    ['Miami, FL', 'florida-miami-dade-special-election'],
    ['miami dade', 'florida-miami-dade-special-election'],
    ['Cook County', 'illinois-evanston-city-election'],
    ['arizona', 'arizona-phoenix-city-election'],
    ['Évanston', 'illinois-evanston-city-election'],
    ['Senate 39', 'florida-miami-dade-special-election'],
    ['Phoenix council Districts 2 and 4', 'arizona-phoenix-city-election'],
  ])('matches %s', (query, slug) => {
    expect(matchingCandidateLists(query).map((list) => list.slug)).toEqual([slug]);
  });

  it('never flashes a miss while a match is being typed', () => {
    for (const query of ['Miami, FL', 'miami dade', 'Cook County', 'City of Evanston', 'Phoenix AZ', 'Maricopa County', 'Florida']) {
      for (let end = 1; end <= query.length; end += 1) expect(matchingCandidateLists(query.slice(0, end)), query.slice(0, end)).not.toEqual([]);
    }
  });

  it.each(['Miami Ohio', 'Miami Beach', 'Phoenix Oregon', 'Chicago', 'foo il'])('rejects %s', (query) => {
    expect(matchingCandidateLists(query)).toEqual([]);
  });

  it('shows all lists for empty or filler-only searches', () => {
    for (const query of ['', 'City of 2027 candidate list', 'ballot election primary runoff mayor council']) {
      expect(matchingCandidateLists(query)).toHaveLength(CITY_CANDIDATE_LISTS.length);
    }
  });

  it('encodes a missing place in the support email', () => {
    const url = new URL(requestCandidateListUrl('  Miami Beach, FL & beyond  '));
    expect(url.protocol).toBe('mailto:');
    expect(url.pathname).toBe('support@bananaintelligence.ai');
    expect(url.searchParams.get('subject')).toBe('Candidate list request');
    expect(url.searchParams.get('body')).toBe('Please add a candidate list for Miami Beach, FL & beyond.');
  });
});
