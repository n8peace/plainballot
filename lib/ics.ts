// The "Add to calendar" file, built in the voter's browser. It holds the election's name, its day,
// and the official link. Nothing about the voter goes in: no address and no district.
import { electionDay } from './next-election';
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

type Event = Pick<UpcomingElection, 'state' | 'stateName' | 'date' | 'name' | 'place' | 'ifNeeded' | 'sources' | 'districtsOnly' | 'contestOnly' | 'statewideQuestion' | 'note' | 'match' | 'party' | 'nonpartisan' | 'registerBy'>;

/** The calendar title. Two elections on one day for one place must not read the same. */
export function eventTitle(e: Pick<Event, 'stateName' | 'name' | 'place' | 'ifNeeded' | 'districtsOnly'>): string {
  const where = e.place ? `${e.place}, ${e.stateName}` : e.stateName;
  return `${where} ${e.name}${e.ifNeeded ? ' (if needed)' : ''}${e.districtsOnly && !e.place ? ' (some districts only)' : ''}`;
}

export function electionIcs(e: Event, now = new Date()): string {
  const url = e.sources[0].url;
  const notes = [
    e.party?.note,
    e.party?.rule.map((part) => part.text).join(''),
    e.nonpartisan?.text,
    e.contestOnly && !e.statewideQuestion && 'Only if your area has a contest that day.',
    e.note?.map((part) => part.text).join(''),
    e.place && `Voters in ${e.place}.`,
    e.districtsOnly && !e.place && 'Only some districts vote in this.',
    e.match === 'maybe' && !e.contestOnly && 'This might apply to you: we could not tell which district you are in.',
    `Check the official page, because dates can change: ${url}`,
  ].filter(Boolean).join(' ');
  // A date, not "register by": the file stays on a calendar after the day has passed.
  const deadline = e.registerBy && [`Registration deadline: ${electionDay(e.registerBy.date)}.`, e.registerBy.cutoff?.text, e.registerBy.laterRegistration?.text].filter(Boolean).join(' ');
  // A statewide and a district election, or two cities' elections, can share a day and a name, so they
  // need different IDs.
  const id = `${e.state}-${e.date}-${e.districtsOnly ? 'district' : 'all'}-${`${e.place && !e.districtsOnly ? `${e.place} ` : ''}${e.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Plain Ballot//Elections//EN',
    'BEGIN:VEVENT',
    `UID:${id}@plainballot.com`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART;VALUE=DATE:${day(e.date)}`,
    `DTEND;VALUE=DATE:${day(e.date, 1)}`,
    `SUMMARY:${escape(eventTitle(e))}`,
    `DESCRIPTION:${escape(deadline ? `${notes}\n${deadline}` : notes)}`,
    `URL:${url}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(fold).join('\r\n');
}
