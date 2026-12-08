import Link from 'next/link';
import { FAMILY, FOOTER_LINKS, STUDIO } from '@/lib/studio';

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
