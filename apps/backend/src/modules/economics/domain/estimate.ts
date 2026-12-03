import { computeTotalBeds, RoomCapacity } from "@/modules/applications/domain/capacity"
import { computeTermDue } from "@/modules/applications/domain/pricing"
import { countsParticipation } from "./cost-item"
import { EventResultTerm } from "./event-result"

export type EstimateTerm = { priceCzk: number; rooms: RoomCapacity[] }

export type Estimate = {
  /** Whole CZK; null when there is neither a participation nor a term to take a price from. */
  averagePrice: number | null
  priceSource: "PARTICIPATIONS" | "TERMS"
  /** Beds of all terms that are not cancelled; 0 while no rooms are set up. */
  capacity: number
}

const average = (prices: number[]): number | null =>
  prices.length
    ? Math.round(prices.reduce((total, price) => total + price, 0) / prices.length)
    : null

/**
 * What the break-even point and the scenarios count with (D-216): the average amount due of the
 * confirmed and archived applications in terms, without them the average price of the terms.
 *
 * @param terms the terms of the event that are not cancelled
 */
export function estimate(applicationTerms: EventResultTerm[], terms: EstimateTerm[]): Estimate {
  const due = applicationTerms.filter((row) => countsParticipation(row.status)).map(computeTermDue)
  return {
    averagePrice: average(due.length ? due : terms.map((term) => term.priceCzk)),
    priceSource: due.length ? "PARTICIPATIONS" : "TERMS",
    capacity: terms.reduce((total, term) => total + computeTotalBeds(term.rooms), 0),
  }
}
