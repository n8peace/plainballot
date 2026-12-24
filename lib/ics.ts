// The "Add to calendar" file, built in the voter's browser. It holds the election's name, its day,
// and the official link. Nothing about the voter goes in: no address and no district.
import type { UpcomingElection } from './types';

const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** Calendar files allow 75 bytes on a line; the rest goes on lines that start with a space. */
function fold(line: string): string {
  const bytes = new TextEncoder();
  const out = [''];
  for (const char of line) {
    if (bytes.encode(out[out.length - 1] + char).length > 75) out.push(' ');
    out[out.length - 1] += char;
  }
  return out.join('\r\n');
}

const day = (date: string, plus = 0) => new Date(Date.parse(`${date}T00:00:00Z`) + plus * 86_400_000).toISOString().slice(0, 10).replace(/-/g, '');

export function electionIcs(e: Pick<UpcomingElection, 'state' | 'stateName' | 'date' | 'name' | 'ifNeeded' | 'sources' | 'districtsOnly' | 'party'>, now = new Date()): string {
  const url = e.sources[0].url;
  const name = `${e.stateName} ${e.name}${e.ifNeeded ? ' (if needed)' : ''}`;
  // A statewide and a district election can share a day and a name, so they need different IDs.
  const id = `${e.state}-${e.date}-${e.districtsOnly ? 'district' : 'all'}-${e.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Plain Ballot//Elections//EN',
    'BEGIN:VEVENT',
    `UID:${id}@plainballot.com`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART;VALUE=DATE:${day(e.date)}`,
    `DTEND;VALUE=DATE:${day(e.date, 1)}`,
    `SUMMARY:${escape(name)}`,
    `DESCRIPTION:${escape(`${e.party ? `${[e.party.note, e.party.rule.map((part) => part.text).join('')].join(' ').trim()} ` : ''}Check the official page, because dates can change: ${url}`)}`,
    `URL:${url}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(fold).join('\r\n');
}
