import type { TermTransport } from "@/features/transport/api/transport"

/** D-352: a ride over capacity is not reported after the last day of its term. */
export function withoutEndedExcess<T extends { terms: TermTransport[] }>(
  data: T,
  today: string,
): T {
  return {
    ...data,
    terms: data.terms.map((term) =>
      term.endsOn >= today
        ? term
        : {
            ...term,
            transports: term.transports.map((transport) => ({ ...transport, exceededBy: 0 })),
          },
    ),
  }
}
