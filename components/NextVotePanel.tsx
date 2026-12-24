'use client';

// The first thing a voter sees after typing an address: when they vote next, with the proof.
import Link from 'next/link';
import { PartyNote } from '@/components/PartyNote';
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
  return (
    <section className="nv" aria-labelledby="nv-head">
      <h2 id="nv-head" className="label">When do I vote next?</h2>
      {next.status !== 'listed' ? (
        <>
          <p className="nv-none">
            {next.status === 'none'
              ? 'We do not list an election for this address yet. Our list is not complete, so check with your local election office.'
              : 'We could not look up your districts, so we cannot say when you vote next. Check with your local election office.'}
          </p>
          <p className="nv-actions">{office}</p>
        </>
      ) : (
        <>
          {next.elections.map((e) => {
            // Someone who cannot take part in a primary still sees what comes after it.
            const later = e.party && next.elections.find((x) => x.date > e.date && !x.party);
            return (
            <div key={`${e.date} ${e.why}`} className="nv-item">
              <p className="nv-date">{e.match === 'maybe' && 'Might apply: '}<time dateTime={e.date}>{electionDay(e.date)}</time>{e.ifNeeded && ' (if needed)'}</p>
              <p className="nv-days">{countdown(e.date, e.ifNeeded, today ?? undefined)}</p>
              <p className="nv-name">{e.stateName} {e.name}{e.offices.length > 0 && <>. On the ballot: {e.offices.join(', ')}</>}</p>
              {e.party && (
                <>
                  <PartyNote party={e.party} />
                  {later && <p className="nv-later">Later on our list: {electionDay(later.date)}{later.ifNeeded && ' (if needed)'}{later.match === 'maybe' && ', which might apply to you'}.</p>}
                </>
              )}
              <p>{e.why}</p>
              {e.registerBy && <RegisterBy {...e.registerBy} what={e.party ? 'primary' : 'election'} live />}
              <p className="nv-actions">
                <button type="button" className="btn" aria-label={`Add to calendar: ${eventTitle(e)}, ${electionDay(e.date)}`} onClick={() => download(e)}>Add to calendar</button>
                {e.page && <Link className="nv-link" href={e.page}>About this election</Link>}
                {office}
              </p>
              <p className="nv-sources">
                {e.sources.length > 1 ? 'Official sources:' : 'Official source:'}
                {e.sources.map((s) => <a key={s.url} className="nv-link" href={s.url}>{s.label}</a>)}
              </p>
            </div>
            );
          })}
          <p className="nv-note">Our list is not complete, and your city or county may vote sooner. Check with your local election office.</p>
        </>
      )}
    </section>
  );
}
