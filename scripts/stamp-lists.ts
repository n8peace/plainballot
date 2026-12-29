import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { CITY_CANDIDATE_LISTS, type CityCandidateList } from '../lib/city-candidates';
import { polite } from '../lib/election-sources';
import { electionIsOver, todayEastern } from '../lib/next-election';
import { checkCandidateList } from './check-2027';

function propertiesNamed(object: ts.ObjectLiteralExpression, name: string) {
  return object.properties.filter((property) => property.name
    && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
    && property.name.text === name);
}

/** Locate the date in its own object and replace only the characters inside its quotes. */
export function rewriteChecked(source: string, slug: string, date: string): string {
  const file = ts.createSourceFile('city-candidates.ts', source, ts.ScriptTarget.Latest);
  const lists: ts.ObjectLiteralExpression[] = [];
  function visit(node: ts.Node) {
    if (ts.isObjectLiteralExpression(node)) {
      for (const property of propertiesNamed(node, 'slug')) {
        if (ts.isPropertyAssignment(property) && ts.isStringLiteral(property.initializer)
          && property.initializer.text === slug) lists.push(node);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  if (lists.length !== 1 || propertiesNamed(lists[0], 'slug').length !== 1) {
    throw new Error(`expected exactly one list for ${slug}`);
  }
  const checked = propertiesNamed(lists[0], 'checked');
  if (checked.length !== 1 || !ts.isPropertyAssignment(checked[0]) || !ts.isStringLiteral(checked[0].initializer)) {
    throw new Error(`expected exactly one checked date for ${slug}`);
  }
  const value = checked[0].initializer;
  const start = value.getStart(file) + 1;
  const end = value.getEnd() - 1;
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const current = source.slice(start, end);
  if (!day.test(current) || !day.test(date)) throw new Error(`expected YYYY-MM-DD dates for ${slug}`);
  if (date <= current) return source;
  return source.slice(0, start) + date + source.slice(end);
}

export async function stampLists(source: string, today: string, check: (list: CityCandidateList) => Promise<string | null>) {
  const results: { slug: string; problem: string | null }[] = [];
  let stamped = source;
  for (const list of CITY_CANDIDATE_LISTS) {
    if (!list.electionDate || electionIsOver(list.electionDate, today)) continue;
    let problem: string | null;
    try {
      problem = await check(list);
      if (problem === null) stamped = rewriteChecked(stamped, list.slug, today);
    } catch (err) {
      problem = err instanceof Error ? err.message : String(err);
    }
    results.push({ slug: list.slug, problem });
  }
  return { source: stamped, results };
}

async function main() {
  const today = todayEastern();
  const file = fileURLToPath(new URL('../lib/city-candidates.ts', import.meta.url));
  const source = readFileSync(file, 'utf8');
  const { gate, fetch } = polite();
  globalThis.fetch = fetch;
  const stamped = await stampLists(source, today, (list) => checkCandidateList(list, gate));
  if (stamped.source !== source) {
    if (readFileSync(file, 'utf8') !== source) throw new Error('city-candidates.ts changed during the checks; run the stamp again');
    writeFileSync(file, stamped.source);
  }
  for (const { slug, problem } of stamped.results) {
    if (problem === null) console.log(`PASS ${slug}`);
    else {
      console.error(`FAIL ${slug}: ${problem}`);
      process.exitCode = 1;
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) void main();
