import { cityCandidates, type CityCandidateList } from './city-candidates';
import { electionPage } from './election-pages';
import { showsPartyNote } from './elections-2027';
import { ballotBoxHasNames, ballotBoxOffice } from './ballot-box';
import { electionDay } from './next-election';
import { partyNote } from './next-vote';
import { SITE_URL } from './share';

const escape = (value: string) => value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
const link = (url: string, label: string) => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(label)} (opens in a new tab)">${escape(label)}</a>`;
const parts = (items: CityCandidateList['sourceNote']) => items.map(({ text, url }) => url ? link(url, text) : escape(text)).join('');

export function ballotBoxFallback(slug: string): string | null {
  const page = electionPage(slug);
  const office = ballotBoxOffice(slug);
  if (!page || !office) return null;
  return `<h1>${escape(page.heading)}</h1><p>Check your county's election site for the current ballot.</p><p>${link(office.url, office.name)}</p>`;
}

export function ballotBoxHtml(slug: string, today: string): string | null {
  const list = cityCandidates(slug);
  const page = electionPage(slug);
  if (!list || !page) return null;
  const current = ballotBoxHasNames(list, today);
  const election = page.elections[0];
  const head = `<h1>${escape(page.heading)}</h1>`;
  const names = list.contests
    ? list.contests.map((contest) => `<section><h2>${escape(contest.label)}</h2><ul>${contest.candidates.map((name) => `<li>${escape(name)}</li>`).join('')}</ul></section>`).join('')
    : `<section><h2>${escape(list.ballotStart)}</h2><ul>${list.candidates.map(({ name }) => `<li>${escape(name)}</li>`).join('')}</ul></section>`;
  // Only what a reader needs beside the names. Deadlines, party rules, and how the election works are on the full page.
  const notes = [
    list.sourceNote.some(({ text, url }) => !url && text.trim()) ? parts(list.sourceNote) : '',
    list.notice.length ? parts(list.notice) : '',
    ...(list.details ?? []).map(escape),
    election?.nonpartisan ? escape(election.nonpartisan.text) : '',
    election && !list.details && showsPartyNote(election) ? escape(partyNote(election.partyRule).note) : '',
  ].filter(Boolean).map((line) => `<p class="note">${line}</p>`).join('');
  const body = current
    ? `<p>${escape(list.answer)}</p><p class="note">${link(list.sourceUrl, 'Official source')} · Checked <time datetime="${escape(list.checked)}">${escape(electionDay(list.checked))}</time></p>${names}${notes}<p class="note">${escape(list.promise ?? "We list every name in the official document and don't endorse anyone.")}</p><p class="full">${link(`${SITE_URL}${page.path}?ct=pb-box`, 'Dates, deadlines, and sources on Plain Ballot')}</p>`
    : ballotBoxFallback(slug)!;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><link rel="canonical" href="${escape(page.url)}"><title>${escape(page.heading)} | Plain Ballot</title><style>
  :root{color-scheme:light dark;font:16px/1.45 system-ui,sans-serif;background:#fff;color:#171717}*{box-sizing:border-box}body{margin:0;padding:16px;overflow-wrap:anywhere}main{max-width:700px;margin:auto}h1{font-size:1.25rem;line-height:1.2;margin:0}h2{font-size:1rem;margin:16px 0 4px}p{margin:9px 0}ul{margin:4px 0 0;padding:0;list-style:none}li{padding:6px 0;border-top:1px solid rgb(128 128 128/.3)}.note{font-size:.875rem}a{color:#164b88}.full a{display:inline-block;min-height:44px;align-content:center}a:focus-visible{outline:2px solid currentColor;outline-offset:3px}@media(prefers-color-scheme:dark){:root{background:#171717;color:#f3f3f3}a{color:#9ecaff}}
  </style></head><body><main>${current ? head : ''}${body}</main></body></html>`;
}
