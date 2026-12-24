'use client';

import Link from 'next/link';
import { StudioLines } from './StudioFooter';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Interpretation } from '@/lib/ai/interpret';
import type { Importance, IssueId, Position } from '@/lib/issues';
import { picksFor } from '@/lib/match';
import { sampleBallotHeader } from '@/lib/sample-ballot-header';
import { ELECTION_OVER_SENTENCE, electionIsOver, todayEastern } from '@/lib/next-election';
import { DATA_REPO_URL, decodePrefs, encodePrefs, GITHUB_URL, stateResearchUrl, X_URL } from '@/lib/share';
import type { Ballot, Prefs } from '@/lib/types';
import { AddressInput } from './AddressInput';
import { ComparePanel } from './ComparePanel';
import { ContestCard } from './ContestCard';
import { Dials } from './Dials';
import { IssuePicker } from './IssuePicker';
import { NextVotePanel } from './NextVotePanel';
import { SharePanel } from './SharePanel';
import { WordsInput } from './WordsInput';

const EMPTY: Prefs = { sel: [], pos: {}, imp: {} };
const STORE_KEY = 'pb:prefs';

function daysUntil(date: string): number | null {
  if (!date) return null;
  const d = Math.ceil((new Date(`${date}T07:00:00`).getTime() - Date.now()) / 864e5);
  return d > 0 ? d : null;
}

function longDate(date: string) {
  return date ? new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '';
}

export function BallotApp({ initialBallot, friend = null }: { initialBallot: Ballot; friend?: Prefs | null }) {
  const [ballot, setBallot] = useState(initialBallot);
  const [prefs, setPrefs] = useState<Prefs>(EMPTY);
  const [tab, setTab] = useState<'words' | 'dials'>('dials');
  const [flash, setFlash] = useState<IssueId | null>(null);
  const [showParty, setShowParty] = useState(false);
  const [address, setAddress] = useState('');
  const [looking, setLooking] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [days, setDays] = useState<number | null>(null);
  const [jump, setJump] = useState(false);
  const [showCompare, setShowCompare] = useState(!!friend);
  const [askStuck, setAskStuck] = useState(false);
  const [sampleDismissed, setSampleDismissed] = useState(false);
  const [stars, setStars] = useState<number | null>(null);
  const askRef = useRef<HTMLElement>(null);
  const dialsRef = useRef<HTMLElement>(null);
  const ballotRef = useRef<HTMLElement>(null);

  // Restore answers from a ?p= link or from this device. Nothing leaves the browser.
  useEffect(() => {
    const fromUrl = decodePrefs(new URLSearchParams(location.search).get('p'));
    let saved: Prefs | null = null;
    try { saved = decodePrefs(localStorage.getItem(STORE_KEY)); } catch {}
    const restored = fromUrl ?? saved;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from browser-only storage
    if (restored) { setPrefs(restored); setTab('dials'); }
    setDays(daysUntil(initialBallot.electionDate));
  }, [initialBallot.electionDate]);

  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, encodePrefs(prefs)); } catch {}
  }, [prefs]);

  useEffect(() => {
    fetch('/api/stars').then((r) => r.json()).then((d: { stars: number | null }) => setStars(d.stars)).catch(() => {});
  }, []);
  // Only shown once it's social proof, not a zero.
  const starLabel = stars === null || stars < 10 ? '' : ` · ${stars >= 1000 ? `${(stars / 1000).toFixed(1).replace(/\.0$/, '')}k` : stars}`;

  // Once the star/follow box scrolls away, keep its two buttons pinned to the top.
  useEffect(() => {
    if (!('IntersectionObserver' in window) || !askRef.current) return;
    const o = new IntersectionObserver(([e]) => setAskStuck(!e.isIntersecting && e.boundingClientRect.top < 0));
    o.observe(askRef.current);
    return () => o.disconnect();
  }, []);

  // Phone: while the dials are on screen and the ballot isn't, offer a jump to it.
  useEffect(() => {
    if (!('IntersectionObserver' in window) || !dialsRef.current || !ballotRef.current) return;
    const seen = { dials: false, ballot: false };
    const sync = () => setJump(seen.dials && !seen.ballot);
    const a = new IntersectionObserver(([e]) => { seen.dials = e.isIntersecting; sync(); });
    const b = new IntersectionObserver(([e]) => { seen.ballot = e.isIntersecting; sync(); }, { rootMargin: '0px 0px -40% 0px' });
    a.observe(dialsRef.current);
    b.observe(ballotRef.current);
    return () => { a.disconnect(); b.disconnect(); };
  }, []);

  const countFor = useMemo(() => {
    const counts = new Map<IssueId, number>();
    for (const c of ballot.contests) for (const id of c.issues) counts.set(id, (counts.get(id) ?? 0) + 1);
    return (id: IssueId) => counts.get(id) ?? 0;
  }, [ballot]);

  const picks = useMemo(() => picksFor(ballot.contests, prefs), [ballot, prefs]);

  const addIssue = (id: IssueId) => {
    setPrefs((p) => (p.sel.includes(id) ? p : { sel: [...p.sel, id], pos: { ...p.pos, [id]: p.pos[id] ?? 0 }, imp: { ...p.imp, [id]: p.imp[id] ?? 'medium' } }));
    setFlash(id);
  };
  const removeIssue = (id: IssueId) => setPrefs((p) => ({ ...p, sel: p.sel.filter((x) => x !== id) }));
  const setPos = (id: IssueId, v: Position) => setPrefs((p) => ({ ...p, pos: { ...p.pos, [id]: v } }));
  const setImp = (id: IssueId, v: Importance) => setPrefs((p) => ({ ...p, imp: { ...p.imp, [id]: v } }));

  const addFromBallot = (id: IssueId) => {
    addIssue(id);
    setTab('dials');
    requestAnimationFrame(() => document.getElementById(`dial-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  };

  const applyInterpretation = (r: Interpretation) => {
    setPrefs((p) => {
      const next: Prefs = { sel: [...p.sel], pos: { ...p.pos }, imp: { ...p.imp } };
      for (const d of r.dials) {
        if (!next.sel.includes(d.issue)) next.sel.push(d.issue);
        next.pos[d.issue] = d.position;
        next.imp[d.issue] = d.importance;
      }
      return next;
    });
  };

  const lookup = async (e?: React.FormEvent, addr = address) => {
    e?.preventDefault();
    if (addr.trim().length < 5) return;
    setLooking(true);
    setLookupError('');
    try {
      const res = await fetch('/api/ballot', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ address: addr }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Ballot lookup failed.');
      setBallot(data);
      setDays(daysUntil(data.electionDate));
      // The second address box sits far down the page: bring the answer into view.
      requestAnimationFrame(() => document.getElementById('s1')?.scrollIntoView());
    } catch (err) {
      setLookupError((err as Error).message);
    } finally {
      setLooking(false);
    }
  };

  const researched = ballot.contests.filter((c) => c.researched).length;
  const stateName = ballot.districts?.find((d) => d.key.endsWith('/state'))?.label;
  const sampleHeader = ballot.sample ? sampleBallotHeader(ballot) : null;
  const electionOver = !ballot.sample && electionIsOver(ballot.electionDate, todayEastern());

  return (
    <>
      <div className="wrap">
        {ballot.notice && !ballot.sample && <p className="mock-note">{ballot.notice}</p>}

        <header className="mast">
          <div className="mast-top">
            <span className="mast-election">
              <span>{sampleHeader ? <><b>{sampleHeader.label}</b> · {sampleHeader.example}</> : <>{ballot.electionName}{ballot.electionDate ? ` · ${longDate(ballot.electionDate)}` : ''}</>}</span>
              {electionOver && <span className="sample-next">{ELECTION_OVER_SENTENCE}</span>}
              {sampleHeader?.next && <span className="sample-next">{sampleHeader.next.text} {sampleHeader.next.href && <Link className="sample-next-link" href={sampleHeader.next.href}>{sampleHeader.next.linkText}</Link>}</span>}
            </span>
            <span>{days !== null && <><b>{days} {days === 1 ? 'day' : 'days'}</b> to go · </>}Free. No account. No ads.</span>
          </div>
          <h1 className="wordmark">Plain Ballot</h1>
          <div className="mast-sub">Your ballot, matched to your priorities</div>
        </header>
        <hr className="double" />

        <section className="hero">
          <h2>Every race on your ballot, matched to what you care about.</h2>
          <p>Pick your issues, or say them in your own words. We’ll show who fits you, why, and where it came from. <em>We don’t take sides. You do.</em></p>
        </section>

        <section className="ask" aria-labelledby="askH" ref={askRef}>
          <div>
            <h3 id="askH">Free and open source.</h3>
            <p>No ads, no account, no data sold. If it helps, give us a star or a follow.</p>
          </div>
          <div className="ask-btns">
            <a className="btn" href={GITHUB_URL} target="_blank" rel="noopener noreferrer">★ Star the code on GitHub{starLabel}</a>
            <a className="btn ghost" href={X_URL} target="_blank" rel="noopener noreferrer">Follow @n8peace on X</a>
          </div>
        </section>

        <section className="step" aria-labelledby="s1">
          <div className="step-head"><span className="step-num">1</span><h3 id="s1">Where you vote</h3></div>
          <form className="addr" onSubmit={lookup}>
            <div className="field">
              <label className="label" htmlFor="address">Street address and ZIP code</label>
              <AddressInput value={address} onChange={setAddress} onPick={(a) => lookup(undefined, a)} />
            </div>
            <button className="btn" type="submit" disabled={looking || address.trim().length < 5}>{looking ? 'Finding…' : 'Find my ballot'}</button>
          </form>
          {lookupError && <p className="err" role="alert">{lookupError}</p>}
          {ballot.nextVote && <NextVotePanel next={ballot.nextVote} />}
          <p className="notice" style={{ marginTop: 12 }}>
            {ballot.sample
              ? <>Your address is only used to find your ballot. It isn’t stored.</>
              : <>We found <b>{ballot.contests.length} contests</b> on your ballot{ballot.place ? ` in ${ballot.place}` : ''}. {researched < ballot.contests.length && <>We’ve researched {researched} so far.</>}</>}
          </p>
          {ballot.districts && ballot.districts.length > 0 && (
            <div className="districts">
              <span className="label">Your districts</span>
              <ul>{ballot.districts.map((d) => <li key={d.key}>{d.label}</li>)}</ul>
              {(ballot.needsResearch || ballot.partial) && <ResearchCta state={stateName} partial={!!ballot.partial} />}
            </div>
          )}
        </section>

        <section className="step" aria-labelledby="s2" ref={dialsRef}>
          <div className="step-head"><span className="step-num">2</span><h3 id="s2">What you care about</h3><span className="aside">Your ballot updates as you go.</span></div>
          {friend && showCompare && (
            <ComparePanel mine={prefs} theirs={friend} onAdd={addFromBallot} onClose={() => setShowCompare(false)} />
          )}
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'dials'} onClick={() => setTab('dials')}>Pick issues and set dials</button>
            <button role="tab" aria-selected={tab === 'words'} onClick={() => setTab('words')}>In your own words</button>
          </div>
          <div hidden={tab !== 'words'}>
            <WordsInput onApply={applyInterpretation} onDone={() => setTab('dials')} />
          </div>
          <div hidden={tab !== 'dials'}>
            <IssuePicker selected={prefs.sel} countFor={countFor} onToggle={(id) => (prefs.sel.includes(id) ? removeIssue(id) : addIssue(id))} />
            <Dials prefs={prefs} flash={flash} countFor={countFor} onPosition={setPos} onImportance={setImp} onRemove={removeIssue} />
            <p className="hint" style={{ marginTop: 14 }}>Each end of a dial is worded the way its own supporters would say it.</p>
          </div>
        </section>

        <section className="step" aria-labelledby="s3" ref={ballotRef}>
          <div className="step-head">
            <span className="step-num">3</span><h3 id="s3">{ballot.sample ? 'Sample ballot' : 'Your ballot'}</h3>
            {ballot.sample && <span className="sample-tag">Fictional candidates</span>}
            {electionOver && <span className="sample-tag">An election that is over</span>}
          </div>
          <div className="ballot-tools">
            <label className="switch"><input type="checkbox" id="showParty" checked={showParty} onChange={(e) => setShowParty(e.target.checked)} /> Show party labels</label>
            <span className="hint">Hidden, so you see the issues first.</span>
          </div>
          <p className="fit-note"><b>Fit</b> is how closely each record matches your dials. It’s not a poll or a prediction.</p>
          <div className={`ballot-stack ${ballot.sample && !sampleDismissed ? 'blurred' : ''}`}>
            {ballot.sample && !sampleDismissed && (
              <form className="sample-gate" onSubmit={lookup} aria-labelledby="gateH">
                <p className="label">Sample ballot</p>
                <h4 id="gateH">{ballot.needsResearch ? 'Your ballot isn’t covered yet' : 'This is a sample. Find your real ballot.'}</h4>
                <p className="gate-text">
                  {ballot.needsResearch
                    ? ballot.notice
                    : 'The races below are made up, to show how it works. Enter your address to see the races and candidates on your own ballot.'}
                </p>
                {!ballot.needsResearch && (
                  <div className="addr">
                    <div className="field">
                      <label className="label" htmlFor="gate-address">Street address and ZIP code</label>
                      <AddressInput id="gate-address" value={address} onChange={setAddress} onPick={(a) => lookup(undefined, a)} />
                    </div>
                    <button className="btn" type="submit" disabled={looking || address.trim().length < 5}>{looking ? 'Finding…' : 'Find my ballot'}</button>
                  </div>
                )}
                {ballot.needsResearch && (
                  <p><a className="btn" href={stateResearchUrl(stateName)} target="_blank" rel="noopener noreferrer">Help research {stateName ?? 'your area'}</a></p>
                )}
                {lookupError && <p className="err" role="alert">{lookupError}</p>}
                <button type="button" className="rm" onClick={() => setSampleDismissed(true)}>Explore the sample ballot instead</button>
              </form>
            )}
            <div aria-hidden={ballot.sample && !sampleDismissed} className="ballot-cards">
              {ballot.contests.map((c) => (
                <ContestCard key={c.id} contest={c} prefs={prefs} showParty={showParty} place={ballot.place} onAdd={addFromBallot} />
              ))}
            </div>
          </div>
        </section>

        <section className="step" aria-labelledby="s4">
          <div className="step-head"><span className="step-num">4</span><h3 id="s4">Send it to a friend</h3></div>
          <SharePanel picks={picks} prefs={prefs} electionDate={ballot.electionDate} sample={ballot.sample} />
        </section>

        <section className="step" aria-labelledby="s5">
          <div className="step-head"><h3 id="s5">How we stay fair</h3></div>
          <div className="principles">
            <div><h4>No opinions of our own</h4><p>Every match comes from the issues you pick and the dials you set. Two people with the same answers get the same ballot.</p></div>
            <div><h4>Every claim has a source</h4><p>Votes, rulings, questionnaires and public statements, each linked. Every quote is checked word for word against its source.</p></div>
            <div><h4>We say when we don’t know</h4><p>If a candidate hasn’t taken a position, we leave that issue out rather than guess, and tell you we did.</p></div>
            <div><h4>Judges are matched on the record only</h4><p>Judges can’t promise how they’ll rule, so we use what they’ve already done: written opinions and sentencing data.</p></div>
          </div>
        </section>

        <footer>
          <span>Plain Ballot · Nonpartisan · Free</span>
          <span><a href={GITHUB_URL}>Open source</a> · <Link href="/methodology">Methodology</Link> · <Link href="/releases">Changelog</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> · <a href="/.well-known/security.txt">Security</a> · <a href={`${GITHUB_URL}/issues`}>Report a problem</a></span>
        </footer>
        <div className="studio"><StudioLines /></div>
      </div>
      <div className={`askbar ${askStuck ? 'on' : ''}`} aria-hidden={!askStuck}>
        <span className="askbar-name">Plain Ballot <span>· free and open source</span></span>
        <span className="askbar-btns">
          <a className="btn small" href={GITHUB_URL} target="_blank" rel="noopener noreferrer" tabIndex={askStuck ? 0 : -1}>★ Star on GitHub{starLabel}</a>
          <a className="btn small ghost" href={X_URL} target="_blank" rel="noopener noreferrer" tabIndex={askStuck ? 0 : -1}>Follow @n8peace</a>
        </span>
      </div>
      <div className={`jump ${jump ? 'on' : ''}`} aria-hidden={!jump}>
        <span><b>{prefs.sel.length} issues</b> · {picks.filter((p) => p.pick).length} of {picks.length} contests matched</span>
        <a href="#s3" tabIndex={jump ? 0 : -1}>See my ballot</a>
      </div>
    </>
  );
}

/** Invites the voter to research their own area in Open Election Data. */
function ResearchCta({ state, partial }: { state?: string; partial: boolean }) {
  const where = state ?? 'your area';
  return (
    <div className="research-cta">
      <p>
        {partial
          ? <>Outside California we cover U.S. House and Senate races. {where}’s state and local races aren’t researched yet.</>
          : <>{where === 'your area' ? 'Your area' : where} isn’t researched yet.</>}
        {' '}Plain Ballot runs on <b>Open Election Data</b>, free research anyone can add to. Pick one race and research it in about 20 minutes, no coding needed.
      </p>
      <p>
        <a className="btn small" href={stateResearchUrl(state)} target="_blank" rel="noopener noreferrer">Help research {where}</a>{' '}
        <a className="small-link" href={`${DATA_REPO_URL}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noopener noreferrer">How it works</a>
      </p>
    </div>
  );
}
