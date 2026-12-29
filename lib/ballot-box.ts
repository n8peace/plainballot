import type { CityCandidateList } from './city-candidates';

const DAY = 86_400_000;

// Election office landing pages checked 2026-12-29. Keep these independent of ballot PDFs.
const EVANSTON_OFFICE = { url: 'https://www.cityofevanston.org/government/city_clerks_office/elections.php', name: 'City of Evanston elections page' };
const PHOENIX_OFFICE = { url: 'https://www.phoenix.gov/administration/departments/cityclerk/programs-services/elections.html', name: 'City of Phoenix elections page' };
const MIAMI_DADE_OFFICE = { url: 'https://www.votemiamidade.gov/elections/home.page', name: 'Miami-Dade Supervisor of Elections' };

export function ballotBoxOffice(slug: string) {
  if (slug === 'illinois-evanston-city-election') return EVANSTON_OFFICE;
  if (slug === 'arizona-phoenix-city-election') return PHOENIX_OFFICE;
  if (slug === 'florida-miami-dade-special-election') return MIAMI_DADE_OFFICE;
  return null;
}

function dayNumber(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time / DAY : null;
}

/** A candidate list is usable through election day, with a shorter window near the election. */
export function ballotBoxIsCurrent(list: Pick<CityCandidateList, 'checked' | 'electionDate'> | undefined, today: string): boolean {
  if (!list?.checked || !list.electionDate) return false;
  const checked = dayNumber(list.checked);
  const election = dayNumber(list.electionDate);
  const now = dayNumber(today);
  if (checked === null || election === null || now === null || checked > now || election < now) return false;
  return now - checked <= (election - now <= 21 ? 7 : 14);
}

export function ballotBoxHasNames(list: CityCandidateList | undefined, today: string): boolean {
  if (!list || !ballotBoxIsCurrent(list, today) || !list.sourceUrl) return false;
  if (list.contests) return list.contests.length > 0 && list.contests.every((contest) => contest.label && contest.candidates.length > 0 && contest.candidates.every(Boolean));
  return list.candidates.length > 0 && list.candidates.every((candidate) => candidate.name);
}
