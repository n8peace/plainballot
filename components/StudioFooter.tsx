import Link from 'next/link';
import { ANSWERS } from '../lib/answers';
import { GUIDES } from '../lib/voter-help';
import { FAMILY, FOOTER_LINKS, STUDIO } from '../lib/studio';

const VOTER_PAGE_LINKS = [
  { href: '/compare', label: 'How is Plain Ballot different from other voter guides?' },
  { href: '/what-is', label: 'Ballot words, explained' },
];

/** The footer links: site pages use Link, outside pages a plain anchor. */
export function FooterLinks() {
  return (
    <nav aria-label="About Plain Ballot">
      <div className="pp-footer-links">
        {FOOTER_LINKS.map((l) => l.href.startsWith('/') && !l.href.startsWith('/.well-known')
          ? <Link key={l.href} href={l.href}>{l.label}</Link>
          : <a key={l.href} href={l.href}>{l.label}</a>)}
      </div>
      <section className="pp-voter-questions" aria-labelledby="voter-questions-heading">
        <h2 id="voter-questions-heading">Voter questions</h2>
        <ul>
          {ANSWERS.map((a) => <li key={a.slug}><Link href={`/${a.slug}`}>{a.q}</Link></li>)}
          {GUIDES.map((g) => <li key={g.slug}><Link href={`/${g.slug}`}>{g.q}</Link></li>)}
          {VOTER_PAGE_LINKS.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}
        </ul>
      </section>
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
