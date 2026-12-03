import { computeTotalBeds, RoomCapacity } from "@/modules/applications/domain/capacity"
import { AveragePrice, computeAveragePrice } from "@/modules/applications/domain/pricing"
import { EventResultTerm } from "./event-result"

export type EstimateTerm = { priceCzk: number; rooms: RoomCapacity[] }

export type Estimate = AveragePrice & {
  /** Beds of all terms that are not cancelled; 0 while no rooms are set up. */
  capacity: number
}

/**
 * What the break-even point and the scenarios count with: the average price (D-216) and the
 * capacity of the event.
 *
 * @param terms the terms of the event that are not cancelled
 */
export function estimate(applicationTerms: EventResultTerm[], terms: EstimateTerm[]): Estimate {
  return {
    ...computeAveragePrice(
      applicationTerms,
      terms.map((term) => term.priceCzk),
    ),
    capacity: terms.reduce((total, term) => total + computeTotalBeds(term.rooms), 0),
  }
}
