import { useState } from "react"

import type { OrganizerEvent, PublicPageInput } from "@/features/events/api/events"
import {
  changedValues,
  isSamePublicPage,
  publicPageValues,
} from "@/features/events/components/PublicPageForm/lib/public-page"

/** The typed values of the form, kept in step with the event while nothing is typed. */
export function usePublicPageValues(event: OrganizerEvent) {
  const [values, setValues] = useState<PublicPageInput>(() => publicPageValues(event))
  // What `values` started from and is compared with. The save sets it from its own response, not
  // from the refetched event, which arrives later and would leave the form dirty until then.
  const [baseline, setBaseline] = useState<PublicPageInput>(values)
  const [seen, setSeen] = useState(baseline)
  // The event changed while something was typed here, and that change is not taken over yet.
  const [isBehind, setIsBehind] = useState(false)
  const eventValues = publicPageValues(event)
  const startFrom = (next: PublicPageInput) => {
    setValues(next)
    setBaseline(next)
  }
  // The event changed (edited elsewhere, refetched): take it over once nothing is typed here, which
  // is never overwritten. Set during render so `values` never lags behind the baseline.
  if (!isSamePublicPage(eventValues, seen)) {
    setSeen(eventValues)
    setIsBehind(true)
  } else if (isBehind && isSamePublicPage(values, baseline)) {
    startFrom(eventValues)
    setIsBehind(false)
  }

  return {
    values,
    changes: changedValues(values, baseline),
    isDirty: !isSamePublicPage(values, baseline),
    change: (patch: Partial<PublicPageInput>) => setValues((current) => ({ ...current, ...patch })),
    acceptSaved: (saved: OrganizerEvent) => {
      startFrom(publicPageValues(saved))
      // The save is newer than anything that arrived while typing.
      setIsBehind(false)
    },
    // The event as it is now, not the baseline, which is older when it changed while typing.
    reset: () => startFrom(eventValues),
  }
}
