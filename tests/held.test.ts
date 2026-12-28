import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContestCard } from '../components/ContestCard';
import { RaceStory } from '../components/Paper';
import { forAgents, RULES } from '../lib/agent-rules';
import { AGENTS_MD } from '../lib/agents-md';
import { fileToContest, PositionsFileSchema } from '../lib/ballot/positions';
import { explain, picksFor, rank, score } from '../lib/match';
import { picksText } from '../lib/share';
import { HELD_LABELS, NO_MATCH_LABEL, type Ballot, type Contest, type Prefs } from '../lib/types';

const URL_HELD = 'https://example.com/issues';
const HELD_LABEL = HELD_LABELS['source-changed'];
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

afterEach(() => { vi.restoreAllMocks(); });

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
});

describe('links', () => {
  it.each(['javascript:alert(1)', 'data:text/html,x', 'mailto:a@example.com', 'ftp://example.com/a', 'not a link'])('never accepts %s as a source', (sourceUrl) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(PositionsFileSchema.safeParse(file([{ name: 'A', stances: { housing: { ...yes, sourceUrl } } }])).success).toBe(false);
    const c = load({ ...HELD, held: { housing: { reason: 'source-changed', sourceUrl } } });
    expect(c.choices[0].held).toEqual({ housing: { reason: 'source-changed' } });
    expect(paper(c)).not.toContain(sourceUrl);
  });

  it.each(['http://example.com/a', 'https://example.com/a'])('accepts %s', (sourceUrl) => {
    expect(PositionsFileSchema.safeParse(file([{ name: 'A', stances: { housing: { ...yes, sourceUrl } } }])).success).toBe(true);
  });
});

describe('a bad hold', () => {
  const voter: Prefs = { sel: ['tax'], pos: { tax: 2 }, imp: {} };
  const tax = { ...yes, toward: 'lower taxes' };
  const good = held.housing;

  it.each([
    ['unknown reason', { tax: { ...good, reason: 'other' } }],
    ['missing link', { tax: { reason: 'source-changed' } }],
    ['bad link', { tax: { ...good, sourceUrl: 'javascript:alert(1)' } }],
    ['empty entry', { tax: null }],
    ['unknown issue', { taxs: good }],
    ['not an object', ['tax']],
  ])('keeps the race, holds the issue with no link, shows no match, and is logged: %s', (_, bad) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const c = load({ name: 'Ann A', stances: {}, held: bad }, { name: 'Bob B', stances: { tax } });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Bad hold for Ann A'));
    expect(c.choices.map((ch) => ch.name)).toEqual(['Ann A', 'Bob B']);
    expect(c.choices[0].held?.tax).toEqual({ reason: 'source-changed' });
    expect(rank(c, voter).map((r) => r.score.match)).toEqual([null, null]);
    expect(picksFor([c], voter)[0]).toMatchObject({ pick: null, rechecking: true });
    for (const html of [paper(c, voter), card(c, voter)]) {
      expect(html).toContain(HELD_LABEL);
      expect(html).toContain(NO_MATCH_LABEL);
      expect(html).not.toMatch(/% fit|Original source|javascript:/);
    }
  });

  it('shows no match when the issue is unknown, even if every position is present', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const c = load({ name: 'Ann A', stances: { tax }, held: { taxs: good } }, { name: 'Bob B', stances: { tax } });
    expect(rank(c, voter).map((r) => r.score.match)).toEqual([null, null]);
    const ballot = { electionName: 'x', electionDate: '2026-11-03', place: '', sample: false, contests: [c] } as Ballot;
    expect(forAgents(ballot).contests[0].noBestMatch).toBe(NO_MATCH_LABEL);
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

describe.each(['agents-disagreed', 'no-source-found'] as const)('a position held because of %s', (reason) => {
  const hold = { reason, sourceUrl: URL_HELD };
  // What the research files keep so nothing is lost. It must never reach a voter.
  const contest = () => load({ name: 'Held Person', stances: {}, held: { housing: { ...hold, position: yes } } }, FULL);

  it('keeps the reason and source, and drops the old position', () => {
    expect(contest().choices[0].held).toEqual({ housing: hold });
    expect(contest().choices[0].stances).toEqual({});
  });

  it('says why on every view, and never that the source changed', () => {
    const voter: Prefs = { sel: ['housing'], pos: { housing: 2 }, imp: {} };
    for (const html of [paper(contest()), card(contest(), voter)]) {
      expect(html).toContain(HELD_LABELS[reason]);
      expect(html).not.toContain(HELD_LABEL);
    }
    const ballot = { electionName: 'x', electionDate: '2026-11-03', place: '', sample: false, contests: [contest()] } as Ballot;
    expect(forAgents(ballot).contests[0].choices[0].held).toEqual({ housing: { note: HELD_LABELS[reason], source: URL_HELD } });
  });
});

describe('a held position and the match', () => {
  const voter: Prefs = { sel: ['housing', 'tax'], pos: { housing: 2, tax: 2 }, imp: { housing: 'high' } };
  const tax = { toward: 'lower taxes', strength: 'strong', text: 'Said taxes should go down.', quote: 'taxes should go down', sourceUrl: 'https://example.org/t' };

  const PAUSED = 'No best match shown. A position in this race is under review.';
  const A = { name: 'Ann A', stances: { tax } };
  const B = { name: 'Bob B', stances: { tax: { ...tax, strength: 'lean' }, housing: no } };

  /** No fit, leader, bar, pick or reordering, and the plain line, everywhere a voter looks. */
  const expectNoRanking = (c: Contest, prefs = voter) => {
    expect(c.choices.map((ch) => score(ch, c, prefs).match)).toEqual(c.choices.map(() => null));
    expect(rank(c, prefs).map((r) => r.choice.name)).toEqual(c.choices.map((ch) => ch.name));
    expect(picksFor([c], prefs)).toEqual([{ office: c.office, pick: null, rechecking: true }]);
    expect(picksText(picksFor([c], prefs), '2026-11-03')).toContain('no best match shown, a position is under review');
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

  it('does not claim a result would flip because of a hold on an issue with no side set', () => {
    // Bob is closer on taxes, but not by enough to win even as the top priority.
    const s = (toward: string, strength: string) => ({ ...yes, toward, strength });
    const bob = { name: 'Bob B', stances: { tax: s('lower taxes', 'strong'), housing: s('slower growth', 'strong') } };
    const ann = { tax: s('lower taxes', 'lean'), housing: s('building more housing', 'strong') };
    const mk = (hold?: object) => fileToContest(PositionsFileSchema.parse({ ...file([{ name: 'Ann A', stances: ann, held: hold }, bob]), issues: ['housing', 'tax', 'schools'] }));
    const prefs: Prefs = { sel: ['housing', 'tax', 'schools'], pos: { housing: 2, tax: -2 }, imp: {} };
    for (const c of [mk(), mk({ schools: held.housing })]) {
      expect(explain(c, prefs, rank(c, prefs))).toMatchObject({ decisive: 'housing', counter: 'tax', counterFlips: false });
    }
  });

  it('says "either side" on a measure', () => {
    const c = fileToContest(PositionsFileSchema.parse({ ...file([{ name: 'Yes', stances: {}, held }, { name: 'No', stances: { housing: no } }]), kind: 'measure' }));
    expect(card(c, voter)).toContain('for or against either side.');
    expect(card(c, voter)).not.toMatch(/for or against (Yes|No)/);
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
    for (const text of [RULES, AGENTS_MD]) for (const label of [...Object.values(HELD_LABELS), NO_MATCH_LABEL]) expect(text).toContain(label);
  });
});
