import { CITY_CANDIDATE_LISTS } from './city-candidates';

type CandidateListPlace = { places: readonly string[]; stateCode: string; label: string; election: string; scope?: string };

export const CANDIDATE_LIST_PLACES: Record<string, CandidateListPlace> = {
  'illinois-evanston-city-election': { places: ['Evanston', 'Cook County', 'Illinois'], stateCode: 'IL', label: 'Evanston, Illinois', election: 'Mayor primary' },
  'florida-miami-dade-special-election': { places: ['Miami', 'Miami-Dade County', 'Florida', 'Senate 39', 'House 111', 'House 112'], stateCode: 'FL', label: 'Miami-Dade County, Florida', election: 'Special primary', scope: 'Covers Senate 39 and House 111 and 112 only' },
  'arizona-phoenix-city-election': { places: ['Phoenix', 'Maricopa County', 'Arizona', 'Council Districts 2 and 4'], stateCode: 'AZ', label: 'Phoenix, Arizona', election: 'City Council runoff', scope: 'Districts 2 and 4' },
};

const FILLER = new Set(['city', 'of', 'county', 'election', 'primary', 'runoff', 'mayor', 'council', 'candidate', 'candidates', 'list', 'ballot', '2027', 'and']);

function words(value: string): string[] {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

export function matchingCandidateLists(query: string) {
  const typed = words(query);
  const last = typed.at(-1);
  // The last word may be half typed: "cit" on the way to "city", or "mi" on the way to "miami".
  const terms = typed.filter((word, i) => !FILLER.has(word) && !(i === typed.length - 1 && [...FILLER].some((filler) => filler.startsWith(word))));
  if (!terms.length) return CITY_CANDIDATE_LISTS;
  return CITY_CANDIDATE_LISTS.filter((list) => {
    const entry = CANDIDATE_LIST_PLACES[list.slug];
    if (!entry) return false;
    const placeWords = entry.places.flatMap(words);
    return terms.every((term) => term === entry.stateCode.toLowerCase()
      || ((term === last || !/^[a-z]{1,2}$/.test(term)) && placeWords.some((word) => word.startsWith(term))));
  });
}

export function requestCandidateListUrl(place: string): string {
  return `mailto:support@bananaintelligence.ai?subject=${encodeURIComponent('Candidate list request')}&body=${encodeURIComponent(`Please add a candidate list for ${place.trim()}.`)}`;
}
