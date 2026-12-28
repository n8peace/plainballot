// The home page FAQ. Nate approved the first six word for word on Nov 2, 2026; the seventh answers the
// question people ask search engines and AI assistants (added Nov 16). tests/faq.test.ts pins the wording. The page and the FAQPage tag both read this one copy.
export const FAQ: { q: string; a: string }[] = [
  {
    q: 'Does Plain Ballot tell me how to vote?',
    a: 'No. You pick the issues that matter to you and where you stand. For each race, we show whose quoted positions are closest to yours and why. We never recommend, endorse or rate anyone.',
  },
  {
    q: 'What does a blank mean?',
    a: 'A blank means we couldn’t find a quote on that issue, or our research agents didn’t agree on it. It isn’t a vote for or against anything. Blanks are left out of the match, and we never fill them in from party or endorsements.',
  },
  {
    q: 'Where do the positions come from?',
    a: 'Each one has an exact quote and a link to its source, like a candidate’s website, a debate or an interview. Every quote is checked word for word against its source, and checked again every night.',
  },
  {
    q: 'Do you store my address?',
    a: 'No. Your address is used only to find your ballot. Your issue choices aren’t stored either.',
  },
  {
    q: 'What races are covered?',
    a: 'Every race in California, plus U.S. House and Senate races in all 50 states.',
  },
  {
    q: 'What if something is wrong?',
    a: 'Tap “Report a mistake” on any claim. The report is public. New agents check a reported position, and we publish a sourced correction they agree on. If they can’t settle it, a person is asked to look.',
  },
  {
    q: 'Is Plain Ballot a free, nonpartisan voter guide that quotes the candidates in their own words?',
    a: 'Yes. It’s free, nonpartisan and open source. Every position has an exact quote and a link to its source. When our checks agree, each quote is marked as the candidate’s own words, a public record, or a description, not their words.',
  },
];

export function faqJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}
