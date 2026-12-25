import type { Metadata } from 'next';
import { DATA_REPO_URL, GITHUB_URL, SITE_URL } from './share';

// What search engines read on the home page: a title with the words voters search for,
// and site and organization tags (tests/seo.test.ts).
export const HOME_TITLE = 'Plain Ballot · Free, nonpartisan voter guide';

// One promise everywhere: the hero line, this description, and the share image say the same thing.
export const SITE_DESCRIPTION =
  'Who’s on your ballot, and where they stand, what each candidate said or did, quoted exactly, with a link to every source. Free, nonpartisan, no account.';

/** Files whose history sets the home page's dateModified and sitemap date. */
export const HOME_PAGE_SOURCES = [
  'app/page.tsx',
  'components/BallotHero.tsx',
  'components/Paper.tsx',
  'lib/ballot/sample.ts',
  'components/DeadlineLines.tsx',
  'lib/deadlines.ts',
  'lib/state-time.ts',
  'lib/elections-2027.ts',
  'lib/faq.ts',
  'lib/next-election.ts',
  'lib/sample-ballot-header.ts',
];

export const ORGANIZATION = {
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: 'Plain Ballot',
  url: SITE_URL,
  logo: `${SITE_URL}/icon.svg`,
  sameAs: [GITHUB_URL, DATA_REPO_URL],
  parentOrganization: { '@type': 'Organization', name: 'Banana Intelligence, LLC', url: 'https://bananaintelligence.ai' },
};

export function homeJsonLd(dateModified?: string) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ORGANIZATION,
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: 'Plain Ballot',
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        inLanguage: 'en-US',
        ...(dateModified ? { dateModified } : {}),
        publisher: { '@id': ORGANIZATION['@id'] },
      },
    ],
  };
}

/** The site's share image (app/opengraph-image.tsx). */
export const SHARE_IMAGE = '/opengraph-image';

/** One page's tags: title, description, canonical link, and social tags with the page's own URL. */
export function pageMetadata({ title, description = SITE_DESCRIPTION, path }: { title: string; description?: string; path: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    // A page that sets its own social tags loses the inherited share image, so name it here.
    openGraph: { title, description, url: path, siteName: 'Plain Ballot', type: 'website', images: [SHARE_IMAGE] },
    twitter: { card: 'summary_large_image', title, description, creator: '@n8peace', images: [SHARE_IMAGE] },
  };
}

/** Search title: the page's question, with the site name when it fits in 60 characters. */
export function searchTitle(q: string): string {
  const t = `${q} · Plain Ballot`;
  if (t.length <= 60) return t;
  if (q.length <= 60) return q;
  const cut = q.slice(0, 57);
  const prefix = /\s/.test(q[57]) ? cut.trimEnd() : cut.match(/^(.*)\s+\S*$/)?.[1].trimEnd() ?? '';
  return `${prefix}...`;
}

/** Search description: whole sentences from the start of the text, up to 160 characters. */
export function searchDescription(text: string): string {
  const abbreviation = /(?:\b(?:inc|co|corp|st|no|dr|mr|ms)|\bu\.s|\be\.g|\bi\.e)\.$/i;
  let end = 0;
  for (const match of text.matchAll(/[.!?](?:["'”’])?(?=\s|$)/g)) {
    const next = match.index + match[0].length;
    const beforeClosingQuote = text.slice(0, next).replace(/["'”’]$/, '');
    if (abbreviation.test(beforeClosingQuote)) continue;
    if (next > 160) break;
    end = next;
  }
  return text.slice(0, end).trim() || text.slice(0, 157).replace(/\s+\S*$/, '') + '...';
}
