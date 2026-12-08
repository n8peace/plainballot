// The Banana Intelligence studio footer, shared by every Banana product site (studio kit, Dec 2026).
// Size is never faked: only live products and pages that exist are listed.
import { DATA_REPO_URL, GITHUB_URL, X_URL } from './share';

const CT = 'ballot';

export const STUDIO = {
  name: 'Banana Intelligence, LLC',
  url: `https://bananaintelligence.ai/?ct=${CT}`,
  address: '131 Continental Dr, Suite 305, Newark, DE 19713, US',
  contact: 'support@bananaintelligence.ai',
};

/** The other live Banana products, one link each. */
export const FAMILY = [
  { name: 'DayStart', url: `https://daystartai.app/?ct=${CT}` },
  { name: 'My Happenings', url: `https://myhappenings.com/?ct=${CT}` },
  { name: 'Artifact News', url: `https://artifactnews.ai/?ct=${CT}` },
  { name: 'Spooky Particles', url: `https://spookyparticles.com/?ct=${CT}` },
  { name: 'Louie', url: `https://louietheemail.com/?ct=${CT}` },
];

/** Footer links. Internal paths must answer 200 on the built site (tests/studio.test.ts). */
export const FOOTER_LINKS: { label: string; href: string }[] = [
  { label: 'How it works', href: '/methodology' },
  { label: 'Changelog', href: '/releases' },
  { label: 'Open data', href: DATA_REPO_URL },
  { label: 'Code', href: GITHUB_URL },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
  { label: 'Security', href: '/.well-known/security.txt' },
  { label: '@n8peace', href: X_URL },
];
