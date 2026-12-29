import { cityCandidates } from './city-candidates';
import { ballotBoxOffice } from './ballot-box';
import { electionPage } from './election-pages';
import { SITE_URL } from './share';

/** Tall enough for each list at 320 px wide (measured December 29, 2026); a longer list scrolls inside the box. */
export function ballotBoxHeight(slug: string): number {
  const contests = cityCandidates(slug)?.contests;
  return contests ? (contests.length > 2 ? 980 : 690) : 820;
}

export function ballotBoxSnippet(slug: string): string | null {
  const list = cityCandidates(slug);
  const page = electionPage(slug);
  const office = ballotBoxOffice(slug);
  if (!list || !page || !office) return null;
  const height = ballotBoxHeight(slug);
  const escape = (value: string) => value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
  return `<iframe src="${SITE_URL}/embed/${slug}" title="${escape(page.heading)}" loading="lazy" style="width:100%;height:${height}px;border:0" referrerpolicy="strict-origin-when-cross-origin"></iframe>\n<a href="${escape(office.url)}">${escape(office.name)}</a>`;
}
