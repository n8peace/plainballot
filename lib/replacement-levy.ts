import { SITE_URL } from './share';

export const PATH = '/what-is/replacement-levy-washington';
export const URL = `${SITE_URL}${PATH}`;
export const CHECKED = '2026-12-29';
export const TITLE = 'What is a replacement levy in Washington?';
export const DESCRIPTION = 'A Washington replacement levy takes the place of an ending school levy. See the pass rule, a property tax example, and February 2027 election dates.';
export const ANSWER = 'In Washington, a replacement levy is a property tax measure that takes the place of a school levy that is ending. It may ask for a different amount. Compare the proposed dollar totals and rate with the old levy.';
export const ELECTION_PATH = '/elections/2027/washington-local-election-day';

export const SOURCES = {
  ospi: 'https://ospi.k12.wa.us/sites/default/files/2022-12/2020OrganizationandFinancingofSchools.pdf',
  revenue: 'https://dor.wa.gov/book/export/html/928',
  calendar: 'https://sos.wa.gov/elections/calendar',
  clark: 'https://clark.wa.gov/elections/february-9-2027-special-election',
};

export const MEASURES = [
  { name: 'Vancouver Proposition 8', title: 'Replacement of Expiring Educational Programs and Operations Levy', url: 'https://clark.wa.gov/media/document/242301' },
  { name: 'Woodland Proposition 1', title: 'School Support Levy for Educational Programs and Operations', url: 'https://clark.wa.gov/media/document/241121' },
  { name: 'Green Mountain Proposition 5', title: 'Three-Year Replacement Educational Programs and Operations Levy', url: 'https://clark.wa.gov/media/document/242396' },
  { name: 'Central Kitsap Proposition 1', title: 'Replacement School Support Levy for Educational Enrichment Programs and Operations', url: 'https://ckschools.org/school-support-levy' },
];

export const JSON_LD = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: TITLE,
    description: DESCRIPTION,
    url: URL,
    inLanguage: 'en-US',
    dateModified: CHECKED,
    isPartOf: { '@type': 'WebSite', name: 'Plain Ballot', url: SITE_URL },
    citation: Object.values(SOURCES),
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Plain Ballot', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Ballot words', item: `${SITE_URL}/what-is` },
        { '@type': 'ListItem', position: 3, name: TITLE, item: URL },
      ],
    },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [{ '@type': 'Question', name: 'What is a replacement levy?', acceptedAnswer: { '@type': 'Answer', text: ANSWER } }],
  },
];
