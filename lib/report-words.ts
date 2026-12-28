// What the report form tells a voter. Every line must stay true of what the research repo's
// recheck does: it rechecks one position, and sends everything else to a person.

export const rechecks = (issue: string): boolean => issue !== 'roster' && issue !== 'other';

export const hint = (issue: string): string =>
  `Reports are public, and we attach no name or email. ${rechecks(issue) ? 'Research agents recheck it. If they can’t settle it, it goes to a person.' : 'A person needs to review this kind.'} Any correction is public.`;

export const filed = (number: number, issue: string): string =>
  `Thanks. Report #${number} is filed ${rechecks(issue) ? 'and in line for an automatic recheck' : 'for a person to review'}. You can follow it on GitHub.`;

/** Shown when the site can't file it: the voter submits it, and no label means no recheck. */
export const BY_HAND = 'We opened a pre-filled report on GitHub. Submit it there, under your GitHub name, for a person to review.';
