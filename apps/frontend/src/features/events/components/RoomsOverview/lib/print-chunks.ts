import type { AssignmentRoom } from "@/features/events/api/room-assignments"

import { overviewBeds, type OverviewBed } from "./room-overview"

/**
 * Beds of one room that stay together on paper. A room has at most this many beds in one piece, so
 * the piece (header and rows) fits an A4 page; a bigger room is printed in several pieces, each
 * with a repeated header, instead of letting the browser cut it through a row.
 */
const PRINT_CHUNK_BEDS = 20

export const isSplitOnPaper = (room: AssignmentRoom) => overviewBeds(room).length > PRINT_CHUNK_BEDS

export function chunkBeds(beds: OverviewBed[]): OverviewBed[][] {
  const chunks: OverviewBed[][] = []
  for (let i = 0; i < beds.length; i += PRINT_CHUNK_BEDS) {
    chunks.push(beds.slice(i, i + PRINT_CHUNK_BEDS))
  }
  return chunks.length > 0 ? chunks : [[]]
}
