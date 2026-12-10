import { useEffect, useState } from "react"
import { useQueryClient, type UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { usePrintChecklist } from "@/hooks/usePrintChecklist"
import { formatDate } from "@/lib/date"
import { notify } from "@/lib/notify"
import { termLine } from "@/lib/term-label"

import { applicationsQueryOptions } from "@/features/event-overview/api/applications"
import type { TermOccupancy } from "@/features/event-overview/api/occupancy"

export function useApplicationPrint({
  eventId,
  eventName,
  occupancy,
  filteredTermId,
}: {
  eventId: string
  eventName?: string
  occupancy: UseQueryResult<{ terms: TermOccupancy[] }>
  filteredTermId?: string
}) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const { checklist, isPreparing, print, cancel } = usePrintChecklist()
  const [isChoosingTerm, setIsChoosingTerm] = useState(false)
  const terms = occupancy.data?.terms ?? []

  useEffect(() => {
    const cancelWhenOffline = () => {
      if (cancel()) notify.error(t("printChecklist.offline"))
    }
    window.addEventListener("offline", cancelWhenOffline)
    return () => window.removeEventListener("offline", cancelWhenOffline)
  }, [cancel, t])

  const printTerm = (term: TermOccupancy) => {
    if (!eventName) return
    setIsChoosingTerm(false)
    if (!navigator.onLine) {
      notify.error(t("printChecklist.offline"))
      return
    }
    void print(async () => {
      const title = t("printChecklist.title")
      const applications = await client.fetchQuery({
        ...applicationsQueryOptions(eventId, { term: term.id, status: "PARTICIPATING" }),
        staleTime: 0,
        networkMode: "always",
        retry: false,
      })
      return {
        title,
        headline: eventName,
        context: termLine(term),
        detailHeading: t("printChecklist.birthDate"),
        footer: `${eventName} · ${title}`,
        rows: applications
          .toSorted(
            (a, b) =>
              a.lastName.localeCompare(b.lastName, "cs") ||
              a.firstName.localeCompare(b.firstName, "cs"),
          )
          .map(({ id, firstName, lastName, birthDate }) => ({
            id,
            name: `${firstName} ${lastName}`,
            detail: formatDate(birthDate),
          })),
      }
    })
  }

  const start = () => {
    if (isPreparing) return
    if (!navigator.onLine) {
      notify.error(t("printChecklist.offline"))
      return
    }
    if (!eventName) {
      notify.error(t("printChecklist.eventUnavailable"))
      return
    }
    if (!occupancy.data) {
      if (occupancy.isError) {
        notify.error(t("printChecklist.termsUnavailable"))
        void occupancy.refetch()
      } else {
        notify.info(t("printChecklist.termsLoading"))
      }
      return
    }
    const selectedTerm = terms.find((term) => term.id === filteredTermId)
    const [firstTerm] = terms
    if (selectedTerm) printTerm(selectedTerm)
    else if (!filteredTermId && terms.length === 1 && firstTerm) printTerm(firstTerm)
    else if (terms.length === 0) notify.error(t("printChecklist.noTerms"))
    else setIsChoosingTerm(true)
  }

  return { checklist, isPreparing, isChoosingTerm, setIsChoosingTerm, start, printTerm, terms }
}
