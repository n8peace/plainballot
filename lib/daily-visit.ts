const STORAGE_KEY = 'bi-last-visit';

type DailyVisitName = 'Daily visit new' | 'Daily visit returning';

type DailyVisitOptions = {
  hostname: string;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  send: (name: DailyVisitName) => void;
  today: string;
};

function isReturningVisit(lastVisit: string | null, today: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(lastVisit ?? '');
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const lastVisitUtc = Date.UTC(year, month - 1, day);
  const parsed = new Date(lastVisitUtc);
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return false;
  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);
  const gap = (Date.UTC(todayYear, todayMonth - 1, todayDay) - lastVisitUtc) / 86_400_000;
  return gap >= 1 && gap <= 7;
}

/** Counts at most one visit per local date on Plain Ballot's production hosts. */
export function countDailyVisit({ hostname, storage, send, today }: DailyVisitOptions) {
  try {
    if (hostname !== 'plainballot.com' && hostname !== 'www.plainballot.com') return;
    const lastVisit = storage.getItem(STORAGE_KEY);
    if (lastVisit === today) return;
    send(isReturningVisit(lastVisit, today) ? 'Daily visit returning' : 'Daily visit new');
    storage.setItem(STORAGE_KEY, today);
  } catch { /* blocked storage or analytics never breaks the page */ }
}
