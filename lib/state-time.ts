// The day a registration deadline runs on is the state's own, not Eastern's. Where a state has more
// than one time zone this is the latest of them, so nobody is told a day is over while it is not.
const ZONES: Record<string, string[]> = {
  'America/New_York': ['ct', 'dc', 'de', 'ga', 'ma', 'md', 'me', 'nc', 'nh', 'nj', 'ny', 'oh', 'pa', 'ri', 'sc', 'va', 'vt', 'wv'],
  'America/Chicago': ['al', 'ar', 'fl', 'ia', 'il', 'in', 'ky', 'la', 'mi', 'mn', 'mo', 'ms', 'ok', 'tn', 'wi'],
  'America/Denver': ['co', 'ks', 'mt', 'nd', 'ne', 'nm', 'sd', 'tx', 'ut', 'wy'],
  'America/Phoenix': ['az'],
  'America/Los_Angeles': ['ca', 'id', 'nv', 'or', 'wa'],
  'America/Adak': ['ak'],
  'Pacific/Honolulu': ['hi'],
};

export function stateZone(state: string): string {
  const zone = Object.keys(ZONES).find((z) => ZONES[z].includes(state));
  if (!zone) throw new Error(`no time zone for ${state}`);
  return zone;
}

/** YYYY-MM-DD in a time zone, whatever zone the reader is in. */
export function dayIn(zone: string, now = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: zone });
}

/** "2026-12-25T14". US zones are whole hours from UTC, so a day only turns when this does. */
export function utcHour(now = new Date()): string {
  return now.toISOString().slice(0, 13);
}

export function dayAtHour(zone: string, hour: string): string {
  return dayIn(zone, new Date(`${hour}:00:00Z`));
}
