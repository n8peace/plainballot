'use client';

import { useEffect, useRef, useState } from 'react';
import { matchingCandidateLists, requestCandidateListUrl } from '@/lib/candidate-list-search';

export type CandidateListChoice = {
  slug: string;
  place: string;
  election: string;
  date: string;
  heading: string;
  snippet: string;
  height: number;
  scope?: string;
};

export function CandidateListPicker({ choices }: { choices: CandidateListChoice[] }) {
  const [query, setQuery] = useState('');
  const [chosenSlug, setChosenSlug] = useState<string | undefined>(undefined);
  const [copyStatus, setCopyStatus] = useState<{ slug: string; message: string } | null>(null);
  const codeRef = useRef<HTMLTextAreaElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [picks, setPicks] = useState(0);
  // A tap on a list goes straight to its Copy button, which sits below the other lists on a phone.
  useEffect(() => {
    if (!picks) return;
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: 'start' });
  }, [picks]);
  const matches = matchingCandidateLists(query);
  const available = choices.filter((choice) => matches.some((list) => list.slug === choice.slug));
  const selected = available.find((choice) => choice.slug === chosenSlug) ?? available[0];
  const miss = query.trim() && !available.length;
  const requestLink = requestCandidateListUrl(query);

  async function copyCode() {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.snippet);
      setCopyStatus({ slug: selected.slug, message: 'Copied. Paste it into your page.' });
    } catch {
      codeRef.current?.focus();
      codeRef.current?.select();
      setCopyStatus({ slug: selected.slug, message: 'Select the code below to copy it.' });
    }
  }

  return <>
    <section className="pp-picker" aria-label="Find a candidate list">
      <label htmlFor="candidate-list-search">Your city, county, or state</label>
      <input id="candidate-list-search" type="text" autoComplete="off" value={query} onChange={(event) => {
        setQuery(event.target.value);
        setChosenSlug(undefined);
        setCopyStatus(null);
      }} />
      <p className="pp-sr" role="status" aria-live="polite">{miss ? 'No matching candidate lists.' : `${available.length} candidate ${available.length === 1 ? 'list' : 'lists'} available.`}</p>
    </section>
    {miss && <section className="pp-state-section" aria-label="No matching list">
      <p>We don&apos;t have a list for &quot;{query.trim()}&quot; yet.</p>
      <p className="pp-meta"><a className="pp-next-link" href={requestLink}>Ask us for yours</a></p>
      <p>Here are the {choices.length} we have today:</p>
      <CandidateChoices choices={choices} selectedSlug={undefined} onChoose={(slug) => {
        setQuery(choices.find((choice) => choice.slug === slug)?.place ?? '');
        setChosenSlug(slug);
        setPicks((n) => n + 1);
        setCopyStatus(null);
      }} />
    </section>}
    {!miss && <>
      <section className="pp-state-section" aria-label="Available candidate lists">
        <CandidateChoices choices={available} selectedSlug={selected?.slug} onChoose={(slug) => {
          setChosenSlug(slug);
          setPicks((n) => n + 1);
          setCopyStatus(null);
        }} />
      </section>
      {selected && <section className="pp-state-section pp-picker-result" aria-labelledby="selected-list-heading">
        <h2 id="selected-list-heading" ref={headingRef} tabIndex={-1} className="pp-headline sm">{selected.heading}</h2>
        {!query.trim() && !chosenSlug && <p className="pp-meta">An example. Search or pick yours above.</p>}
        <button type="button" className="pp-btn" onClick={copyCode}>{copyStatus?.slug === selected.slug ? copyStatus.message : 'Copy the code'}</button>
        <p className="pp-sr" role="status" aria-live="polite">{copyStatus?.slug === selected.slug ? copyStatus.message : ''}</p>
        <h3 className="pp-kicker">Preview</h3>
        <iframe src={`/embed/${selected.slug}`} title={selected.heading} loading="lazy" style={{ width: '100%', height: selected.height, border: 0 }} referrerPolicy="strict-origin-when-cross-origin" />
        <label className="pp-kicker" htmlFor="candidate-list-code">Code</label>
        <textarea id="candidate-list-code" ref={codeRef} readOnly value={selected.snippet} rows={5} aria-label={`${selected.heading} embed code`} />
      </section>}
    </>}
  </>;
}

function CandidateChoices({ choices, selectedSlug, onChoose }: { choices: CandidateListChoice[]; selectedSlug?: string; onChoose: (slug: string) => void }) {
  return <div className="pp-picker-choices">
    {choices.map((choice) => <button key={choice.slug} type="button" aria-pressed={choice.slug === selectedSlug} onClick={() => onChoose(choice.slug)}>
      <strong>{choice.place}</strong>
      <span>{choice.election}{choice.scope && <>. {choice.scope}</>}</span>
      <time dateTime={choice.date}>{new Date(`${choice.date}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</time>
    </button>)}
  </div>;
}
