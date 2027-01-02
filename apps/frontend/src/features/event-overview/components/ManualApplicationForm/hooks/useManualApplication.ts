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
 * The manual application from the first field to the saved record: the form in two steps, the check
 * of free beds and the save. A term without a free bed (known before the save or refused by the
 * server) opens the capacity confirmation, where the organizer confirms exceeding it, goes back or
 * moves the participant to the waitlist.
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
  const [step, setStep] = useState<"PARTICIPANT" | "TERMS" | "CAPACITY">("PARTICIPANT")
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

  // The capacity step is about what was submitted, the steps before it about what is filled in now.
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

  const save = (values: ManualApplicationValues) => {
    const input = toManualApplicationInput(values, terms)
    setPayload(input)
    if (overCapacity.length > 0) {
      setStep("CAPACITY")
      setIsOverCapacityConfirmed(false)
    } else {
      mutation.mutate(input)
    }
  }
  const openTerms = () => {
    // The terms are not on screen yet, so a missing one is no error of the first step.
    form.clearErrors("statuses")
    setStep("TERMS")
  }
  // Both steps are one form and one schema: the first step goes on once only the terms are missing.
  const submit = form.handleSubmit(
    (values) => {
      if (step === "PARTICIPANT") openTerms()
      else save(values)
    },
    (errors) => {
      const isParticipantValid = Object.keys(errors).every((name) => name === "statuses")
      if (step === "PARTICIPANT" && isParticipantValid) openTerms()
    },
  )
  const returnTo = (previous: "PARTICIPANT" | "TERMS") => {
    mutation.reset()
    setStep(previous)
  }

  return {
    form,
    occupancy,
    step,
    submit,
    goBack: () => returnTo("PARTICIPANT"),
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
      onBack: () => returnTo("TERMS"),
      onWaitlist: () => {
        form.setValue(
          "statuses",
          Object.fromEntries(
            Object.entries(form.getValues("statuses")).map(([id, status]) => [
              id,
              warnedTerms.some((term) => term.id === id) ? "WAITLISTED" : status,
            ]),
          ),
        )
        returnTo("TERMS")
      },
    },
  }
}
