import { z } from 'zod';
import { ISSUE_IDS, NEITHER, issueById, toPosition, type IssueId, type Position } from '../issues';
import type { Choice, Contest, Voice } from '../types';
import { HOLD_REASONS } from '../types';
import { allContests, contestsForDivision, type RawContest } from './data';

// Researched positions come from Open Election Data, the open research repo
// (see ./data.ts). They publish once independent agents agree and every quote
// verifies; `reviewed: true` marks contests a person has also checked (shown to voters).

// Links a voter can tap: web pages only, never javascript:, data: or mailto:.
const WebUrl = z.url({ protocol: /^https?$/ });

// In the files, a stance names its side in words (the dial's short label), so a
// person writing or reviewing research can't put someone on the wrong end by
// flipping a sign. It's converted to a number when loaded.
const StanceSchema = z.object({
  toward: z.string(),
  strength: z.enum(['lean', 'strong']),
  text: z.string().min(10).max(240),
  quote: z.string().min(12),
  sourceUrl: WebUrl,
  /** Whose words the quote is (own, record, reported), only when independent checks agreed. */
  voice: z.enum(['own', 'record', 'reported']).optional(),
  /** How many independent research agents agreed, e.g. "3/3" or "7/10". */
  agreement: z.string().regex(/^\d+\/\d+$/).optional(),
});

const StancesSchema = z.partialRecord(z.enum(ISSUE_IDS), StanceSchema).transform((rec, ctx) => {
  const out: Partial<Record<IssueId, { pos: Position; text: string; quote: string; sourceUrl: string; voice?: Voice; agreement?: string }>> = {};
  for (const [id, s] of Object.entries(rec) as [IssueId, z.infer<typeof StanceSchema>][]) {
    if (!s) continue;
    const pos = toPosition(id, s.toward, s.strength);
    if (pos === null) {
      const i = issueById[id];
      ctx.addIssue({ code: 'custom', path: [id, 'toward'], message: `"${s.toward}" isn't a side of ${i.name}. Use "${i.l}", "${i.r}" or "${NEITHER}".` });
      continue;
    }
    out[id] = { pos, text: s.text, quote: s.quote, sourceUrl: s.sourceUrl, voice: s.voice, agreement: s.agreement };
  }
  return out;
});

// A position taken down while it is under review. No side, claim or quote gets through.
const HeldSchema = z.object({ reason: z.enum(HOLD_REASONS), sourceUrl: WebUrl });
const isIssue = (id: string): id is IssueId => (ISSUE_IDS as readonly string[]).includes(id);

/**
 * Reads one choice's holds. A bad hold never removes the race: the issue is still held, without a
 * link, and a hold that names no known issue marks the choice `holdUnclear`. Both are logged.
 */
function readHeld(raw: unknown, name: string): Pick<Choice, 'held' | 'holdUnclear'> {
  if (raw === undefined || raw === null) return {};
  const warn = (what: string) => console.warn(`Bad hold for ${name}: ${what}. The race shows no match for it.`);
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    warn('held is not an object keyed by issue');
    return { holdUnclear: true };
  }
  const held: NonNullable<Choice['held']> = {};
  let unclear = false;
  for (const [id, h] of Object.entries(raw)) {
    if (!isIssue(id)) {
      warn(`"${id}" is not an issue`);
      unclear = true;
      continue;
    }
    const p = HeldSchema.safeParse(h);
    if (!p.success) warn(`${id} needs a known reason and an http or https sourceUrl`);
    // With a bad link, keep a good reason, so the label still says why.
    const reason = HeldSchema.shape.reason.safeParse((h as { reason?: unknown } | null)?.reason);
    held[id] = p.success ? p.data : { reason: reason.success ? reason.data : 'source-changed' };
  }
  return { ...(Object.keys(held).length ? { held } : {}), ...(unclear ? { holdUnclear: true as const } : {}) };
}

export const PositionsFileSchema = z.object({
  office: z.string(),
  district: z.string().optional(),
  /** Which voters see this contest, e.g. "ca/cd-10" or "ca/county-contra-costa". See lib/address/census.ts. */
  division: z.string().regex(/^[a-z]{2}\/[a-z0-9-]+$/, 'Use a division key like "ca/cd-10" or "ca/county-contra-costa"').optional(),
  kind: z.enum(['candidate', 'measure', 'retention']).default('candidate'),
  /** Measures: a plain one-sentence description of what it does. */
  summary: z.string().max(400).optional(),
  issues: z.array(z.enum(ISSUE_IDS)),
  choices: z.array(
    z.object({
      name: z.string(),
      party: z.string().optional(),
      stances: StancesSchema,
      /** Positions being rechecked, by issue. See "Held positions" in docs/ARCHITECTURE.md. */
      held: z.unknown().optional(),
    }).transform(({ held, ...ch }) => ({ ...ch, ...readHeld(held, ch.name) })),
  ),
  sources: z.string().optional(),
  /** federal | statewide | legislature | measures, added by the research API. */
  level: z.string().optional(),
  checkedAt: z.string(),
  reviewed: z.boolean(),
});

export type PositionsFile = z.output<typeof PositionsFileSchema>;
/** The on-disk shape (sides named in words). */
export type PositionsFileInput = z.input<typeof PositionsFileSchema>;

export const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const contestKey = (office: string, district?: string) => slug([office, district].filter(Boolean).join(' '));
export const nameKey = (name: string) => slug(name).split('-').filter((p) => p.length > 1).sort().join('-');

function parse(raw: RawContest[]): PositionsFile[] {
  return raw.flatMap((r) => {
    const p = PositionsFileSchema.safeParse(r);
    if (!p.success) console.warn(`Skipping ${r.id ?? 'a contest'}: ${p.error.message}`);
    return p.success ? [p.data] : [];
  });
}

/** Every researched contest, keyed by contest. */
export async function loadPositions(): Promise<Map<string, PositionsFile>> {
  return new Map(parse(await allContests()).map((f) => [contestKey(f.office, f.district), f]));
}

// Within the same district, the order offices appear on a California ballot.
// Checked in this order so "Lieutenant Governor" doesn't match "Governor".
const OFFICE_ORDER: [RegExp, number][] = [
  [/lieutenant governor/i, 1], [/governor/i, 0], [/secretary of state/i, 2], [/controller/i, 3], [/treasurer/i, 4],
  [/attorney general/i, 5], [/insurance commissioner/i, 6], [/board of equalization/i, 7],
];
export function officeRank(f: PositionsFile): number {
  if (f.kind === 'measure') return Number(/\d+/.exec(f.office)?.[0]) || 0;
  return OFFICE_ORDER.find(([re]) => re.test(f.office))?.[1] ?? 500;
}

/** Researched contests for a voter's districts, used before official candidate lists are published. */
export async function contestsForDivisions(keys: string[], opts: { level?: string } = {}): Promise<Contest[]> {
  const files = parse((await Promise.all(keys.map((k) => contestsForDivision(k).catch(() => [])))).flat())
    .filter((f) => f.division && keys.includes(f.division) && (!opts.level || f.level === opts.level));
  // Same order as the voter's districts: statewide, U.S. House, legislature, county, city, schools.
  // Printed-ballot order: partisan statewide offices, then U.S. Senate, House and
  // legislature (by district), then nonpartisan offices, then judges, then measures.
  const group = (f: PositionsFile) =>
    f.kind === 'measure' ? 4
      : f.kind === 'retention' ? 3
        : /superintendent/i.test(f.office) ? 2
          : f.division!.endsWith('/state') && !/u\.?\s?s\.?\s*senat|united states senat/i.test(f.office) ? 0 : 1;
  const sortKey = new Map(files.map((f) => [f, [group(f), keys.indexOf(f.division!), officeRank(f)]]));
  // Compare field by field, so no key can overflow into another.
  files.sort((a, b) => {
    const [x, y] = [sortKey.get(a)!, sortKey.get(b)!];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  });
  return files.map((f) => fileToContest(f));
}

/** A choice's holds. When one is unclear, every gap may be the held position, so none is called "not found". */
function heldFor(f: PositionsFile, ch: PositionsFile['choices'][number]): Pick<Choice, 'held' | 'holdUnclear'> {
  if (!ch.holdUnclear) return ch.held ? { held: ch.held } : {};
  const gaps = f.issues.filter((id) => !ch.stances[id]).map((id) => [id, { reason: 'source-changed' as const }]);
  return { held: { ...Object.fromEntries(gaps), ...ch.held }, holdUnclear: true };
}

export function fileToContest(f: PositionsFile): Contest {
  const measure = f.kind === 'measure';
  return {
    id: contestKey(f.office, f.district),
    division: f.division,
    kind: measure ? 'measure' : 'candidate',
    office: f.office,
    sub: [f.district, measure ? 'Yes or No' : 'Vote for one'].filter(Boolean).join(' · '),
    summary: f.summary,
    issues: f.issues,
    researched: true,
    reviewedByPerson: f.reviewed,
    sources: f.sources,
    checkedAt: f.checkedAt,
    choices: f.choices.map((ch) => ({
      id: slug(ch.name),
      name: ch.name,
      party: ch.party,
      stances: Object.fromEntries(
        // Held wins: if a file lists an issue both ways, the position is never shown or scored.
        Object.entries(ch.stances).filter(([id, s]) => s && !ch.held?.[id as IssueId]).map(([id, s]) => [id, { pos: s!.pos, text: s!.text, quote: s!.quote, sourceUrl: s!.sourceUrl, voice: s!.voice, agreement: s!.agreement }]),
      ),
      ...heldFor(f, ch),
    })),
  };
}
