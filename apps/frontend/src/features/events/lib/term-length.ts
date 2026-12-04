/**
 * D-297: a term lasts at most one calendar year — the end is at the latest the same day a year after
 * the start; a start on 29 February may end on 28 February. Mirrors the API check (`TERM_TOO_LONG`),
 * so the form tells the organizer before saving. Expects valid ISO dates.
 */
export function isWithinMaxTermLength(startsOn: string, endsOn: string): boolean {
  const [year = 0, month = 0, day = 0] = startsOn.split("-").map(Number)
  const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
  const lastDay = month === 2 && !isLeap(year + 1) ? 28 : day
  const latest = (year + 1) * 10_000 + month * 100 + Math.min(day, lastDay)
  // Compared as numbers: the year after 9999 has five digits and text comparison would fail.
  return Number(endsOn.replace(/-/g, "")) <= latest
}
