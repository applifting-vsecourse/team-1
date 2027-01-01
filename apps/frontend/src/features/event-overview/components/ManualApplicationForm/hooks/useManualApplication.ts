import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useForm, useWatch, type Resolver } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import {
  createManualApplication,
  type ManualApplicationInput,
} from "@/features/event-overview/api/manualApplication"
import { occupancyQueryOptions } from "@/features/event-overview/api/occupancy"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import {
  bedFigures,
  createManualApplicationSchema,
  emptyManualApplication,
  isCapacityExceeded,
  termsOverCapacity,
  toManualApplicationInput,
  type ManualApplicationDraft,
  type ManualApplicationValues,
  type ManualTermOption,
} from "@/features/event-overview/lib/manual-application"

/**
 * The manual application from the first field to the saved record: the form, the check of free beds
 * and the save. A term without a free bed (known before the save or refused by the server) opens
 * the capacity step, where the organizer confirms exceeding it or moves the participant to the
 * waitlist.
 */
export function useManualApplication(eventId: string, terms: ManualTermOption[]) {
  const { t } = useTranslation(["eventOverview", "common"])
  const occupancy = useQuery(occupancyQueryOptions(eventId))
  const client = useQueryClient()
  const navigate = useNavigate()
  const schema = useMemo(() => createManualApplicationSchema(t), [t])
  const form = useForm<ManualApplicationDraft, unknown, ManualApplicationValues>({
    // The schema is the stricter twin of the draft: it also demands a gender.
    resolver: zodResolver(schema) as Resolver<
      ManualApplicationDraft,
      unknown,
      ManualApplicationValues
    >,
    defaultValues: emptyManualApplication,
  })
  const [gender, statuses] = useWatch({ control: form.control, name: ["gender", "statuses"] })
  const [step, setStep] = useState<"FORM" | "CAPACITY">("FORM")
  const [isOverCapacityConfirmed, setIsOverCapacityConfirmed] = useState(false)
  const [payload, setPayload] = useState<ManualApplicationInput | null>(null)
  const mutation = useMutation({
    mutationFn: (input: ManualApplicationInput) => createManualApplication(eventId, input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: overviewKeys.all() })
      void client.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
      notify.success(t("manual.created"))
      void navigate({ to: ROUTES.organizer.eventApplications, params: { eventId }, replace: true })
    },
    onError: (error) => {
      if (isCapacityExceeded(error)) {
        setStep("CAPACITY")
        setIsOverCapacityConfirmed(false)
        void occupancy.refetch()
      }
    },
  })

  // The capacity step is about what was submitted, the form about what is filled in now.
  const submitted = step === "CAPACITY" ? payload : null
  const checkedStatuses = submitted
    ? Object.fromEntries(submitted.terms.map(({ termId, status }) => [termId, status]))
    : statuses
  const checkedGender = submitted ? submitted.gender : gender
  const overCapacity = termsOverCapacity(
    terms,
    checkedStatuses,
    checkedGender,
    occupancy.data?.terms,
  )
  // The server can refuse a term that still has a free bed here: then all the confirmed ones are named.
  const warnedTerms =
    overCapacity.length > 0
      ? overCapacity
      : terms.filter((term) => checkedStatuses[term.id] === "CONFIRMED")

  const submit = form.handleSubmit((values) => {
    const input = toManualApplicationInput(values, terms)
    setPayload(input)
    if (overCapacity.length > 0) {
      setStep("CAPACITY")
      setIsOverCapacityConfirmed(false)
    } else {
      mutation.mutate(input)
    }
  })

  return {
    form,
    occupancy,
    step,
    submit,
    isPending: mutation.isPending,
    error: mutation.error,
    capacity: {
      terms: warnedTerms,
      figuresOf: (termId: string) => bedFigures(occupancy.data?.terms, termId, checkedGender),
      isConfirmed: isOverCapacityConfirmed,
      onConfirmedChange: setIsOverCapacityConfirmed,
      onCreate: () => {
        if (payload) mutation.mutate({ ...payload, confirmOverCapacity: true })
      },
      onReturn: () => {
        form.setValue(
          "statuses",
          Object.fromEntries(
            Object.entries(form.getValues("statuses")).map(([id, status]) => [
              id,
              warnedTerms.some((term) => term.id === id) ? "WAITLISTED" : status,
            ]),
          ),
        )
        setStep("FORM")
      },
    },
  }
}
