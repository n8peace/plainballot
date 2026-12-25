'use client';

// The first thing a voter sees after typing an address: when they vote next, with the proof.
import Link from 'next/link';
import { CountyLine } from '@/components/CountyLine';
import { LinkedText, PartyNote } from '@/components/PartyNote';
import { RegisterBy } from '@/components/RegisterBy';
import { useToday } from '@/components/useToday';
import { countdown } from '@/lib/countdown';
import { electionIcs, eventTitle } from '@/lib/ics';
import { electionDay, todayEastern } from '@/lib/next-election';
import type { NextVote, UpcomingElection } from '@/lib/types';

function download(e: UpcomingElection) {
  const url = URL.createObjectURL(new Blob([electionIcs(e)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `election-${e.date}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  // An iPhone may read the file well after the tap.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function NextVotePanel({ next }: { next: NextVote }) {
  // This panel only ever renders in the reader's browser, so it can start from their day.
  const today = useToday(todayEastern());
  const office = <a className="nv-link" href={next.officeUrl}>Find your election office</a>;
  // Everything up to the first election that surely applies stays open. Later ones fold away, so
  // the ballot below is close.
  const held = next.status === 'held' ? next.held ?? [] : [];
  const elections = next.status === 'listed' || next.status === 'held' ? next.elections : [];
  const sure = elections.find((e) => e.match !== 'maybe')?.date ?? elections[0]?.date;
  const soonest = elections.filter((e) => e.date <= sure);
  const later = elections.slice(soonest.length);
  const item = (e: UpcomingElection) => {
    // Someone who cannot take part in a primary still sees what comes after it.
    const after = e.party && next.elections.find((x) => x.date > e.date && !x.party);
    return (
    <div key={`${e.date} ${e.why}`} className="nv-item">
      <p className="nv-date">{e.match === 'maybe' && 'Might apply: '}<time dateTime={e.date}>{electionDay(e.date)}</time>{e.ifNeeded && ' (if needed)'}</p>
      <p className="nv-days">{countdown(e.date, e.ifNeeded, today ?? undefined)}</p>
      <p className="nv-name">{e.place ? `${e.place}, ${e.stateName}` : e.stateName} {e.name}{e.offices.length > 0 && <>. On the ballot: {e.offices.join(', ')}</>}</p>
      {e.registerBy && <RegisterBy {...e.registerBy} what={/primary/i.test(e.name) && !e.mixedBallot ? 'primary' : 'election'} live />}
      {e.nonpartisan && <p><a className="nv-link" href={e.nonpartisan.url}>{e.nonpartisan.text}</a></p>}
      {e.party && (
        <>
          <PartyNote party={e.party} />
          {after && <p className="nv-later">Later on our list: {electionDay(after.date)}{after.ifNeeded && ' (if needed)'}{after.match === 'maybe' && ', which might apply to you'}.</p>}
        </>
      )}
      {e.note && <p><LinkedText parts={e.note} /></p>}
      <p>{e.why}{e.contestOnly && e.officialOfficeUrl && <> <a className="nv-link" href={e.officialOfficeUrl}>{e.officialOfficeText ?? 'Check the official office.'}</a></>}</p>
      <p className="nv-actions">
        <button type="button" className="btn" aria-label={`Add to calendar: ${eventTitle(e)}, ${electionDay(e.date)}`} onClick={() => download(e)}>Add to calendar</button>
        {e.page && <Link className="nv-link" href={e.page}>About this election</Link>}
        {office}
      </p>
      <details className="nv-src">
        <summary>Official sources ({e.sources.length})</summary>
        <p className="nv-sources">
          {e.sources.map((s) => <a key={s.url} className="nv-link" href={s.url}>{s.label}</a>)}
        </p>
      </details>
    </div>
    );
  };
  return (
    <section className="nv" aria-labelledby="nv-head">
      <h2 id="nv-head" className="label">When do I vote next?</h2>
      {held.map((sentence) => <p key={sentence} className="nv-none">{sentence}</p>)}
      {held.length > 0 && next.heldLines && <p className="nv-none"><CountyLine lines={next.heldLines} server={todayEastern()} /></p>}
      {held.length > 0 && <p className="nv-actions">{office}</p>}
      {held.length > 0 && elections.length > 0 && <p className="nv-other">Other dates we have confirmed. You may vote sooner.</p>}
      {next.status === 'none' || next.status === 'unknown-place' ? (
        <>
          <p className="nv-none">
            {next.status === 'none'
              ? 'We do not list an election for this address yet. Our list is not complete, so check with your local election office.'
              : 'We could not look up your districts, so we cannot say when you vote next. Check with your local election office.'}
          </p>
          <p className="nv-actions">{office}</p>
        </>
      ) : elections.length > 0 && (
        <>
          {soonest.map(item)}
          {later.length > 0 && (
            <details className="nv-more">
              <summary>Later elections on our list ({later.length})</summary>
              {later.map(item)}
            </details>
          )}
          <p className="nv-note">Our list is not complete, and your city or county may vote sooner. Check with your local election office.</p>
        </>
      )}
    </section>
  );
}
