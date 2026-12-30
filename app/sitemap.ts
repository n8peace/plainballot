import type { MetadataRoute } from 'next';
import { allContests, dataUpdated, type RawContest } from '@/lib/ballot/data';
import { raceEntries } from '@/lib/ballot/race-share';
import { statePageChanged, statePageUrl, statesCovered } from '@/lib/ballot/state-races';
import { citablePage, pageUpdated } from '@/lib/citable';
import { lastChanged, newest } from '@/lib/page-dates';
import { SITE_URL } from '@/lib/share';
import { TERMS, termChanged, termExamples, termUrl, termsHubChanged } from '@/lib/terms';
import { PAGE_2027, PAGE_NEXT_BALLOT, changed2027 } from '@/lib/elections-2027';
import { electionPages, pageChanged } from '@/lib/election-pages';
import { HOME_PAGE_SOURCES } from '@/lib/seo';
import { ANSWERS, ANSWER_FILES, answerUrl } from '@/lib/answers';
import { GUIDES, guideUrl } from '@/lib/voter-help';
import { CHECKED as REPLACEMENT_LEVY_CHECKED, URL as REPLACEMENT_LEVY_URL } from '@/lib/replacement-levy';

// Built once per deploy, while git history is on hand. Dates come from git history or the data feed; the new box copy page has a creation-date floor until its first commit.
export const dynamic = 'force-static';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const home = newest(await dataUpdated(), lastChanged(HOME_PAGE_SOURCES));
  const contests = await allContests().catch((err) => {
    console.warn(`sitemap: research data unavailable, race pages left out this deploy: ${err}`);
    return [] as RawContest[];
  });
  const terms = TERMS.filter((t) => termExamples(t, contests).length > 0);
  return [
    { url: SITE_URL, lastModified: home, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/methodology`, lastModified: pageUpdated(citablePage('/methodology')), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/what-we-never-do`, lastModified: pageUpdated(citablePage('/what-we-never-do')), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/compare`, lastModified: pageUpdated(citablePage('/compare')), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/releases`, lastModified: pageUpdated(citablePage('/releases')), changeFrequency: 'weekly', priority: 0.6 },
    { url: `${SITE_URL}/privacy`, lastModified: lastChanged(['app/privacy']), changeFrequency: 'monthly', priority: 0.3 },
    { url: `${SITE_URL}/put-a-ballot-on-your-site`, lastModified: newest('2026-12-29', lastChanged(['app/put-a-ballot-on-your-site/page.tsx'])), changeFrequency: 'monthly', priority: 0.3 },
    { url: `${SITE_URL}/terms`, lastModified: lastChanged(['app/terms']), changeFrequency: 'monthly', priority: 0.3 },
    ...(contests.length ? [{ url: `${SITE_URL}/races`, lastModified: newest(...statesCovered(contests).map((c) => statePageChanged(contests, c))), changeFrequency: 'monthly' as const, priority: 0.6 }] : []),
    ...statesCovered(contests).map((code) => ({ url: statePageUrl(code), lastModified: statePageChanged(contests, code), changeFrequency: 'monthly' as const, priority: 0.6 })),
    { url: `${SITE_URL}/what-is`, lastModified: newest(lastChanged(['app/what-is/page.tsx']), termsHubChanged(terms, contests), REPLACEMENT_LEVY_CHECKED), changeFrequency: 'monthly' as const, priority: 0.5 },
    ...terms.map((t) => ({ url: termUrl(t.slug), lastModified: termChanged(t, contests), changeFrequency: 'monthly' as const, priority: 0.5 })),
    { url: REPLACEMENT_LEVY_URL, lastModified: REPLACEMENT_LEVY_CHECKED, changeFrequency: 'monthly', priority: 0.5 },
    { url: PAGE_NEXT_BALLOT, lastModified: newest(lastChanged(['app/next-ballot/page.tsx']), changed2027()), changeFrequency: 'weekly', priority: 0.6 },
    { url: PAGE_2027, lastModified: newest(lastChanged(['app/elections/2027/page.tsx']), changed2027()), changeFrequency: 'weekly', priority: 0.6 },
    ...electionPages().map((p) => ({ url: p.url, lastModified: newest(lastChanged(['app/elections/2027/[slug]/page.tsx']), pageChanged(p), p.slug === 'washington-local-election-day' ? REPLACEMENT_LEVY_CHECKED : undefined), changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...ANSWERS.map((a) => ({ url: answerUrl(a.slug), lastModified: lastChanged(ANSWER_FILES), changeFrequency: 'monthly' as const, priority: 0.5 })),
    ...GUIDES.map((g) => ({ url: guideUrl(g.slug), lastModified: lastChanged(ANSWER_FILES), changeFrequency: 'monthly' as const, priority: 0.5 })),
    ...raceEntries(contests),
  ];
}
