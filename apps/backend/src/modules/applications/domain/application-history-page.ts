import { HistoryEntry } from "@/modules/applications/domain/application-history"

export const HISTORY_PAGE_SIZE = 20

export type HistoryPage = { total: number; items: HistoryEntry[] }

/**
 * One page (from 1) of the history, which comes newest first. `upTo` is the newest entry of the first
 * page the reader has seen: what happened since is left out, so the rows of later pages don't shift.
 * Null when the history has no such entry.
 */
export function pageOfHistory(
  entries: HistoryEntry[],
  page: number,
  upTo?: string,
): HistoryPage | null {
  const start = upTo === undefined ? 0 : entries.findIndex((entry) => entry.id === upTo)
  if (start < 0) return null
  const seen = entries.slice(start)
  const offset = (page - 1) * HISTORY_PAGE_SIZE
  return { total: seen.length, items: seen.slice(offset, offset + HISTORY_PAGE_SIZE) }
}
