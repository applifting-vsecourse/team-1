import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { formatDateRange } from "@/lib/date"

import type { Stay } from "@/features/participant/api/applications"
import {
  checkStay,
  toFields,
  type StayFormError,
  type StayFormFields,
} from "@/features/participant/components/StayDialog/lib/stay-form"
import { StayFields } from "@/features/participant/components/StayDialog/StayFields"
import type { StayTerm } from "@/features/participant/lib/stay"

export function StayForm({
  term,
  saved,
  subject,
  error,
  isPending,
  onCancel,
  onSave,
}: {
  term: StayTerm
  saved: Stay
  subject: string
  error: Error | null
  isPending: boolean
  onCancel: () => void
  onSave: (stay: Stay) => void
}) {
  const { t } = useTranslation("participant")
  const [fields, setFields] = useState<StayFormFields>(() => toFields(saved))
  const [errors, setErrors] = useState<{ arrival?: string; departure?: string }>({})
  const set = (patch: Partial<StayFormFields>) => setFields({ ...fields, ...patch })

  const message = (side: "arrival" | "departure", reason: StayFormError) => {
    if (reason === "invalid") return t("stay.invalid")
    if (reason === "beforeArrival") return t("stay.departureBeforeArrival")
    const range = {
      range: formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true }).replace(
        /\s?–\s?/,
        ` ${t("stay.and")} `,
      ),
    }
    return t(side === "arrival" ? "stay.arrivalOutside" : "stay.departureOutside", range)
  }

  const submit = () => {
    const { errors: reasons, stay } = checkStay(fields, term)
    setErrors({
      arrival: reasons.arrival && message("arrival", reasons.arrival),
      departure: reasons.departure && message("departure", reasons.departure),
    })
    if (reasons.arrival || reasons.departure) return
    onSave(stay)
  }

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <DialogHeader className="text-left">
        <DialogTitle className="text-2xl">{t("stay.title")}</DialogTitle>
        <DialogDescription className="sr-only">{subject}</DialogDescription>
      </DialogHeader>
      <p className="text-sm text-muted-foreground">{subject}</p>
      <p className="text-sm text-muted-foreground">{t("stay.hint")}</p>
      <StayFields
        id="arrival"
        legend={t("stay.arrivalLabel")}
        date={fields.arrivalDate}
        time={fields.arrivalTime}
        error={errors.arrival}
        term={term}
        removeLabel={t("stay.removeArrival")}
        onRemove={() => set({ arrivalDate: "", arrivalTime: "" })}
        onDate={(arrivalDate) => set({ arrivalDate })}
        onTime={(arrivalTime) => set({ arrivalTime })}
      />
      <StayFields
        id="departure"
        legend={t("stay.departureLabel")}
        date={fields.departureDate}
        time={fields.departureTime}
        error={errors.departure}
        term={term}
        removeLabel={t("stay.removeDeparture")}
        onRemove={() => set({ departureDate: "", departureTime: "" })}
        onDate={(departureDate) => set({ departureDate })}
        onTime={(departureTime) => set({ departureTime })}
      />
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      ) : null}
      <DialogFooter className="flex-row gap-2 sm:justify-end">
        <Button
          type="button"
          variant="ghost"
          size="lg"
          className="flex-1 sm:flex-none"
          disabled={isPending}
          onClick={onCancel}
        >
          {t("stay.cancel")}
        </Button>
        <PendingButton
          isPending={isPending}
          type="submit"
          size="lg"
          className="flex-2 sm:flex-none"
        >
          {t("stay.save")}
        </PendingButton>
      </DialogFooter>
    </form>
  )
}
