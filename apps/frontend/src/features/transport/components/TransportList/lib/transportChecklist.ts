import type { TFunction } from "i18next"

import type { Checklist } from "@/components/molecules/PrintChecklist"
import { formatDate, formatTime, formatWeekday } from "@/lib/date"
import { termLine } from "@/lib/term-label"

import type { TransportParticipants, TransportSummary } from "@/features/transport/api/transport"
import { absenceLabel } from "@/features/transport/components/TransportList/lib/absence"

function capacitySummary(
  t: TFunction<"transport">,
  { capacity, taken, exceededBy }: TransportParticipants,
): string | undefined {
  if (capacity === null) return undefined
  // The count on the card, not the printed rows: those are only the confirmed ones.
  const parts = [t("capacityValue", { count: capacity }), t("takenValue", { count: taken })]
  if (exceededBy > 0) parts.push(t("overCapacity", { count: exceededBy }))
  return parts.join(" · ")
}

/** What goes on paper for one ride. */
export function transportChecklist(
  t: TFunction<"transport">,
  eventName: string,
  { name, departureAt, departurePlace }: TransportSummary,
  data: TransportParticipants,
): Checklist {
  const when = departureAt
    ? [`${formatWeekday(departureAt)} ${formatDate(departureAt)}`, formatTime(departureAt)]
    : []
  return {
    title: t("printChecklist.title"),
    headline: [name, ...when, departurePlace].filter(Boolean).join(" · "),
    context: `${eventName} · ${termLine({ ...data, name: data.termName })}`,
    detailHeading: t("printChecklist.phone"),
    footer: name,
    isHeaderRepeated: true,
    summary: capacitySummary(t, data),
    rows: data.participants.map((person) => ({
      id: person.applicationId,
      name: person.name,
      detail: person.phone,
    })),
    absent: {
      title: t("absent.title", { count: data.absent.length }),
      reasonHeading: t("absent.reasonColumn"),
      rows: data.absent.map((person) => ({
        id: person.applicationId,
        name: person.name,
        detail: person.phone,
        reason: absenceLabel(t, person),
      })),
    },
  }
}
