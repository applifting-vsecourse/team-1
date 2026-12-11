import type { TFunction } from "i18next"

import { formatWeekdayDate } from "@/lib/date"

import type { AbsentParticipant } from "@/features/transport/api/transport"

/** „Přijede později · Po 12. 7. 18:30“, the same on the card and on paper. */
export function absenceLabel(t: TFunction<"transport">, { reason, at }: AbsentParticipant): string {
  // `at` is already Prague wall time: formatting it as an instant would shift it again.
  const when = at ? `${formatWeekdayDate(at.slice(0, 10))} ${at.slice(11)}` : null
  return [t(`absent.${reason}`), when].filter(Boolean).join(" · ")
}
