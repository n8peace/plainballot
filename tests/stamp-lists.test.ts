import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CITY_CANDIDATE_LISTS, EVANSTON_CANDIDATES, PHOENIX_CANDIDATES } from '../lib/city-candidates';
import { rewriteChecked, stampLists } from '../scripts/stamp-lists';

const source = readFileSync(new URL('../lib/city-candidates.ts', import.meta.url), 'utf8');
const fixture = "const a = { slug: 'example', checked: '2027-01-01', note: '2027-01-01' };";

describe('rewriteChecked', () => {
  it.each(CITY_CANDIDATE_LISTS)('changes only the date for $slug', ({ slug, checked }) => {
    const date = '2027-12-31';
    const before = new RegExp(`(slug: '${slug}',\\s+checked: ')${checked}'`);
    const expected = source.replace(before, `$1${date}'`);
    expect(expected).not.toBe(source);
    expect(rewriteChecked(source, slug, date)).toBe(expected);
  });

  it('throws for a wrong slug', () => {
    expect(() => rewriteChecked(fixture, 'wrong', '2027-01-02')).toThrow(/exactly one list/);
  });

  it('throws for duplicate slugs', () => {
    const duplicate = fixture + '\n' + fixture.replace('const a', 'const b').replace(", checked: '2027-01-01'", '');
    expect(() => rewriteChecked(duplicate, 'example', '2027-01-02')).toThrow(/exactly one list/);
  });

  it('throws when the list has zero or two checked fields', () => {
    for (const fields of ['', "checked: '2027-01-01', checked: '2027-01-02',"]) {
      const text = `const list = { slug: 'example', ${fields} };\nconst other = { checked: '2027-01-01' };`;
      expect(() => rewriteChecked(text, 'example', '2027-01-03')).toThrow(/exactly one checked date/);
    }
  });

  it('keeps a newer or equal date', () => {
    expect(rewriteChecked(fixture, 'example', '2026-12-31')).toBe(fixture);
    expect(rewriteChecked(fixture, 'example', '2027-01-01')).toBe(fixture);
  });
});

describe('stampLists', () => {
  it.each([
    'the names in the official ballot order do not match',
    'could not read the source (HTTP 500)',
    'needs a person: robots.txt disallows scripts',
    new Error('invalid source URL'),
  ])('preserves failed and past lists when one list passes (%s)', async (failure) => {
    const today = EVANSTON_CANDIDATES.electionDate!;
    const check = vi.fn()
      .mockResolvedValueOnce(null);
    if (failure instanceof Error) check.mockRejectedValueOnce(failure);
    else check.mockResolvedValueOnce(failure);

    const stamped = await stampLists(source, today, check);

    expect(check.mock.calls).toEqual([[EVANSTON_CANDIDATES], [PHOENIX_CANDIDATES]]);
    expect(stamped.source).toBe(rewriteChecked(source, EVANSTON_CANDIDATES.slug, today));
    expect(stamped.results).toEqual([
      { slug: EVANSTON_CANDIDATES.slug, problem: null },
      { slug: PHOENIX_CANDIDATES.slug, problem: failure instanceof Error ? failure.message : failure },
    ]);
  });
});
