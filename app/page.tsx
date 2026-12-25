import type { Metadata } from 'next';
import { Paper } from '@/components/Paper';
import { SAMPLE_BALLOT } from '@/lib/ballot/sample';
import { HOME_PAGE_SOURCES, HOME_TITLE, homeJsonLd, pageMetadata } from '@/lib/seo';
import { faqJsonLd } from '@/lib/faq';
import { lastChanged } from '@/lib/page-dates';
import { openDeadlines } from '@/lib/deadlines';
import { todayEastern } from '@/lib/next-election';
import './paper.css';

// Canonical here, not in the layout: a layout canonical would point every page at the home page.
export const metadata: Metadata = pageMetadata({ title: HOME_TITLE, path: '/' });

export default function Home() {
  const updated = lastChanged(HOME_PAGE_SOURCES);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd(updated)).replace(/</g, '\\u003c') }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()).replace(/</g, '\\u003c') }} />
      <Paper sample={SAMPLE_BALLOT} deadlines={openDeadlines()} builtOn={todayEastern()} />
    </>
  );
}
