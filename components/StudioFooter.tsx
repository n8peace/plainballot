import Link from 'next/link';
import { FAMILY, FOOTER_LINKS, STUDIO } from '../lib/studio';
import { ANSWERS, VOTER_GUIDE_LINKS } from '../lib/answers';

/** The footer links: site pages use Link, outside pages a plain anchor. */
export function FooterLinks() {
  return (
    <nav aria-label="About Plain Ballot">
      {FOOTER_LINKS.map((l) => l.href.startsWith('/') && !l.href.startsWith('/.well-known')
        ? <Link key={l.href} href={l.href}>{l.label}</Link>
        : <a key={l.href} href={l.href}>{l.label}</a>)}
    </nav>
  );
}

/** The studio lines: the family of products, then the company, its address and contact. */
export function StudioLines() {
  return (
    <>
      <p className="pp-family">
        <a href={STUDIO.url}>A Banana Intelligence product</a>
        {FAMILY.map((p) => <span key={p.name}> · <a href={p.url}>{p.name}</a></span>)}
      </p>
      <p className="pp-legal">© 2026 {STUDIO.name} · {STUDIO.address} · <a href={`mailto:${STUDIO.contact}`}>{STUDIO.contact}</a></p>
    </>
  );
}

/** Plain links to every voter question page, so each is one click from any page with this footer. */
export function VoterQuestions() {
  return (
    <nav aria-label="Voter questions" className="pp-questions">
      <p>Voter questions</p>
      <ul>
        {ANSWERS.map((a) => <li key={a.slug}><Link href={`/${a.slug}`}>{a.q}</Link></li>)}
        {VOTER_GUIDE_LINKS.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}
      </ul>
    </nav>
  );
}
