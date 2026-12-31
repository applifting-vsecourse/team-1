import { useState, type FormEventHandler } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { formatDate } from "@/lib/date"
import { notify } from "@/lib/notify"

import {
  saveTransport,
  transportKeys,
  type TermTransport,
  type TransportKind,
  type TransportSummary,
} from "@/features/transport/api/transport"
import { fromDateTimeValue } from "@/features/transport/lib/departure"
import {
  createTransportSchema,
  toTransportInput,
  transportDefaults,
  type TransportValues,
} from "@/features/transport/lib/transport-form"

export type { TransportValues }

type TransportDialogInput = {
  eventId: string
  term: TermTransport
  initialKind: TransportKind
  transport?: TransportSummary
  canAddOwn: boolean
  copyable: TransportSummary[]
  onClose: () => void
}

export function useTransportDialog({
  eventId,
  term,
  initialKind,
  transport,
  canAddOwn,
  copyable,
  onClose,
}: TransportDialogInput) {
  const { t } = useTranslation("transport")
  const client = useQueryClient()
  const [kind, setKind] = useState(initialKind)
  const isRide = kind === "SCHEDULED"
  const [step, setStep] = useState(1)
  const isAdding = !transport
  const isRideEdit = Boolean(transport) && isRide
  // Without a second type or a ride to copy there is nothing to choose. Dropped only while the
  // wizard is on that step (the data refreshed under it), never from a later step: the step
  // numbers would shift under the user, and saving own transport also changes `canAddOwn`.
  const hasChoice = isAdding && (canAddOwn || copyable.length > 0)
  const [hasTypeStep, setHasTypeStep] = useState(hasChoice)
  if (hasTypeStep && !hasChoice && step === 1) setHasTypeStep(false)
  const total = hasTypeStep && isRide ? 3 : 2
  const isTypeStep = hasTypeStep && step === 1
  const isDepartureStep = isRide && step === (hasTypeStep ? 2 : 1)
  const isAddConfirmation = isAdding && step === total
  const canSubmit = !isAdding || isAddConfirmation
  const hasOptions = isAddConfirmation || (isRideEdit && !isDepartureStep) || (!isAdding && !isRide)
  const schema = createTransportSchema({
    isRide,
    termEndsOn: term.endsOn,
    messages: {
      required: t("required"),
      tooLong: t("tooLong"),
      capacityInvalid: t("capacityInvalid"),
      whenInvalid: t("whenInvalid"),
      afterTermEnd: t("afterTermEnd", { date: formatDate(term.endsOn) }),
    },
  })
  const form = useForm<TransportValues>({
    resolver: zodResolver(schema),
    defaultValues: transportDefaults(transport),
  })
  const mutation = useMutation({
    mutationFn: (values: TransportValues) => {
      const input = toTransportInput(values, isRide)
      return saveTransport(
        eventId,
        input,
        transport ? { id: transport.id } : { termId: term.termId, kind },
      )
    },
    onSuccess: () => client.invalidateQueries({ queryKey: transportKeys.event(eventId) }),
  })
  // Another organizer can add own transport while the dialog is open. Not during our own save,
  // whose refresh takes the offer away too.
  if (isAdding && kind === "OWN" && !canAddOwn && !mutation.isPending && !mutation.isSuccess) {
    setKind("SCHEDULED")
  }
  const advance = async () => {
    if (
      isDepartureStep &&
      !(await form.trigger(["name", "departurePlace", "departureAt"], { shouldFocus: true }))
    ) {
      return
    }
    setStep(step + 1)
  }
  const save = form.handleSubmit(
    async (values) => {
      try {
        await mutation.mutateAsync(values)
      } catch {
        return
      }
      notify.success(t("detailsSaved"))
      onClose()
    },
    (errors) => {
      if (isRideEdit && (errors.name || errors.departurePlace || errors.departureAt)) {
        setStep(1)
      } else if (isRideEdit && (errors.capacity || errors.instructions)) {
        setStep(2)
      }
    },
  )
  const submit: FormEventHandler<HTMLFormElement> = (event) => {
    if (canSubmit) {
      void save(event)
    } else {
      event.preventDefault()
      void advance()
    }
  }

  const [sourceId, setSourceId] = useState("")
  const selectSource = (id: string) => {
    const source = copyable.find((item) => item.id === id)
    setSourceId(source?.id ?? "")
    form.setValue("name", source?.name ?? "")
    form.setValue("departurePlace", source?.departurePlace ?? "")
    form.setValue("instructions", source?.instructions ?? "")
  }
  const goBack = () => {
    mutation.reset()
    setStep(step - 1)
  }

  const isPending = mutation.isPending || form.formState.isSubmitting
  const finalDeparture =
    isRide && isAddConfirmation ? fromDateTimeValue(form.getValues("departureAt")) : null

  return {
    form,
    submit,
    goBack,
    setStep,
    step,
    total,
    kind,
    setKind,
    isRide,
    isRideEdit,
    isAdding,
    isTypeStep,
    isDepartureStep,
    hasOptions,
    canSubmit,
    sourceId,
    selectSource,
    isPending,
    finalDeparture,
    error: mutation.error,
  }
}
