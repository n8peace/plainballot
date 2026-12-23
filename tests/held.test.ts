import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ContestCard } from '../components/ContestCard';
import { RaceStory } from '../components/Paper';
import { forAgents, RULES } from '../lib/agent-rules';
import { AGENTS_MD } from '../lib/agents-md';
import { fileToContest, PositionsFileSchema } from '../lib/ballot/positions';
import { picksFor, rank, score } from '../lib/match';
import { picksText } from '../lib/share';
import { HELD_LABEL, NO_MATCH_LABEL, type Ballot, type Contest, type Prefs } from '../lib/types';

const URL_HELD = 'https://example.com/issues';
const yes = { toward: 'building more housing', strength: 'strong', text: 'Said the city should allow more homes.', quote: 'we need more homes near transit', sourceUrl: 'https://example.org/a' };
const no = { ...yes, toward: 'slower growth' };
const held = { housing: { reason: 'source-changed', sourceUrl: URL_HELD } };
const EMPTY: Prefs = { sel: [], pos: {}, imp: {} };

type RawChoice = { name: string; party?: string; stances: object; held?: object };
const file = (choices: RawChoice[]) => ({
  office: 'U.S. House', district: 'California District 10', division: 'ca/cd-10', kind: 'candidate',
  checkedAt: '2026-12-23', reviewed: false, issues: ['housing', 'tax'], choices,
});
const load = (...choices: RawChoice[]): Contest => fileToContest(PositionsFileSchema.parse(file(choices)));
const paper = (contest: Contest, prefs = EMPTY, showAllQuotes = false) => renderToStaticMarkup(createElement(RaceStory, { contest, prefs, showParty: false, showAllQuotes }));
const card = (contest: Contest, prefs: Prefs) => renderToStaticMarkup(createElement(ContestCard, { contest, prefs, showParty: false, onAdd: () => undefined }));

const HELD = { name: 'Held Person', stances: {}, held };
const NONE = { name: 'Blank Person', stances: {} };
const FULL = { name: 'Quoted Person', stances: { housing: yes } };

describe('loading a held position', () => {
  it('keeps the reason and source, and no side or quote', () => {
    expect(load(HELD).choices[0]).toEqual({ id: 'held-person', name: 'Held Person', party: undefined, stances: {}, held });
  });

  it('adds nothing to data without the field', () => {
    for (const ch of load(NONE, FULL, { ...NONE, held: {} }).choices) expect(ch).not.toHaveProperty('held');
  });

  it('drops the position when a file lists an issue both ways', () => {
    const ch = load({ ...FULL, held }).choices[0];
    expect(ch.stances).toEqual({});
    expect(ch.held).toEqual(held);
  });

  it('refuses a reason the label would not be true for, or a hold with no source', () => {
    for (const bad of [{ reason: 'other', sourceUrl: URL_HELD }, { reason: 'source-changed' }]) {
      expect(PositionsFileSchema.safeParse(file([{ ...HELD, held: { housing: bad } }])).success).toBe(false);
    }
  });
});

describe('what a voter reads', () => {
  it.each([false, true])('gives held, missing and normal positions their own words (all quotes open: %s)', (all) => {
    const cells = paper(load(HELD, NONE, FULL), EMPTY, all).split('role="cell"').slice(1);
    expect(cells[0]).toContain(HELD_LABEL);
    expect(cells[0]).toContain(`href="${URL_HELD}"`);
    expect(cells[0]).not.toContain('No public position found');
    expect(cells[1]).toContain('No public position found');
    expect(cells[1]).not.toContain(HELD_LABEL);
    expect(cells[2]).toContain('building more housing');
    expect(cells[2]).not.toContain(HELD_LABEL);
  });

  it('shows the label even when every position in the race is held', () => {
    const html = paper(load(HELD));
    expect(html).toContain(HELD_LABEL);
    expect(html).not.toContain('No public positions found');
  });

  it('reads the same for every party', () => {
    const [a, b] = ['Democratic', 'Republican'].map((party) => paper(load({ ...HELD, party })));
    expect(a).toBe(b);
  });

  it('never suggests the candidate did something', () => {
    expect(HELD_LABEL).toBe('Source changed. We are rechecking this.');
  });
});

describe('a held position and the match', () => {
  const voter: Prefs = { sel: ['housing', 'tax'], pos: { housing: 2, tax: 2 }, imp: { housing: 'high' } };
  const tax = { toward: 'lower taxes', strength: 'strong', text: 'Said taxes should go down.', quote: 'taxes should go down', sourceUrl: 'https://example.org/t' };

  const PAUSED = 'No best match shown. We are rechecking a source in this race.';
  const A = { name: 'Ann A', stances: { tax } };
  const B = { name: 'Bob B', stances: { tax: { ...tax, strength: 'lean' }, housing: no } };

  /** No fit, leader, bar, pick or reordering, and the plain line, everywhere a voter looks. */
  const expectNoRanking = (c: Contest, prefs = voter) => {
    expect(c.choices.map((ch) => score(ch, c, prefs).match)).toEqual(c.choices.map(() => null));
    expect(rank(c, prefs).map((r) => r.choice.name)).toEqual(c.choices.map((ch) => ch.name));
    expect(picksFor([c], prefs)).toEqual([{ office: c.office, pick: null, rechecking: true }]);
    expect(picksText(picksFor([c], prefs), '2026-11-03')).toContain('no best match shown, a source is being rechecked');
    for (const html of [paper(c, prefs), card(c, prefs)]) {
      expect(html).toContain(PAUSED);
      expect(html).not.toMatch(/% fit|pp-cand top|tied|based on|opt pick|class="bar"|Why /);
    }
  };

  it('one unfavorable position held: no leader appears, and nobody gains', () => {
    const before = load({ ...A, stances: { tax, housing: no } }, { name: 'Bob B', stances: { tax, housing: yes } });
    expect(rank(before, voter)[0].choice.name).toBe('Bob B');
    // Dropping Ann's bad answer alone would have lifted her fit to a tie with Bob.
    expectNoRanking(load({ ...A, held }, { name: 'Bob B', stances: { tax, housing: yes } }));
  });

  it('shows no leader when the hold is on a third candidate, in the research order', () => {
    expectNoRanking(load(B, A, HELD));
  });

  it('still shows everyone\u2019s other positions', () => {
    expect(paper(load({ ...A, held }, B), voter).match(/ower taxes/g)).toHaveLength(2);
  });

  it('changes nothing when the hold is on an issue the voter did not choose', () => {
    const onlyTax: Prefs = { sel: ['tax'], pos: { tax: 2 }, imp: {} };
    const [c, plain] = [load(B, { ...A, held }), load(B, A)];
    expect(rank(c, onlyTax).map((r) => [r.choice.name, r.score.match])).toEqual(rank(plain, onlyTax).map((r) => [r.choice.name, r.score.match]));
    expect(picksFor([c], onlyTax)).toEqual(picksFor([plain], onlyTax));
    expect(paper(c, onlyTax)).toContain('pp-cand top');
    expect(card(c, onlyTax)).toContain('opt pick');
    for (const html of [paper(c, onlyTax), card(c, onlyTax)]) expect(html).not.toContain(PAUSED);
    // Picked, but with no side set, counts for nothing, as it does everywhere else.
    expect(paper(c, { ...onlyTax, sel: ['tax', 'housing'] })).toContain('pp-cand top');
  });

  it('reads the same whichever side or party was held', () => {
    const html = [yes, no].flatMap((housing) => ['Democratic', 'Republican'].map((party) => paper(load({ ...A, party, stances: { tax, housing }, held }, B), voter)));
    expect(new Set(html).size).toBe(1);
  });

  it('is listed apart from issues with no position', () => {
    const c = load(HELD);
    expect(score(c.choices[0], c, voter)).toMatchObject({ held: ['housing'], missing: ['tax'] });
  });

  it('leaves a race with a missing position, and no hold, as it was', () => {
    const c = load(FULL, NONE);
    expect(picksFor([c], voter)).toEqual([{ office: 'U.S. House', pick: 'Quoted Person' }]);
    expect(paper(c, voter)).toContain('pp-cand top');
    expect(card(c, voter)).toContain('opt pick');
  });

  it('is never called "no public position" on the older ballot view', () => {
    const c = load({ name: 'A', stances: { tax }, held });
    const html = card({ ...c, choices: [...c.choices, load({ name: 'B', stances: { housing: no } }).choices[0]] }, { ...voter, pos: { housing: 2, tax: -2 } });
    expect(html).toContain(HELD_LABEL);
    expect(html).toContain(`href="${URL_HELD}"`);
    expect(html).not.toMatch(/A hasn’t taken a public position on housing/);
  });
});

describe('what an AI assistant reads', () => {
  const ballot = (c: Contest) => ({ electionName: 'General', electionDate: '2026-11-03', place: '', sample: false, contests: [c] }) as Ballot;

  it('gets the label and source apart from positions, and nothing new without a hold', () => {
    const [a, b] = forAgents(ballot(load(HELD, NONE))).contests[0].choices;
    expect(a.positions).toEqual({});
    expect(a.held).toEqual({ housing: { note: HELD_LABEL, source: URL_HELD } });
    expect(b).not.toHaveProperty('held');
  });

  it('is told what to say', () => {
    for (const text of [RULES, AGENTS_MD]) for (const label of [HELD_LABEL, NO_MATCH_LABEL]) expect(text).toContain(label);
  });
});
