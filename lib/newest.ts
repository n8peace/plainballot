/** The latest of some YYYY-MM-DD dates, ignoring missing ones. In its own file, with no Node imports,
 *  so browser code can use it too. */
export function newest(...dates: (string | undefined)[]): string | undefined {
  return dates.filter((d): d is string => !!d).sort().at(-1);
}
