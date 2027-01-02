import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { termTitle } from "@/lib/term-label"

import type { OccupancyFigures } from "@/features/event-overview/api/occupancy"
import { ManualSaveError } from "@/features/event-overview/components/ManualApplicationForm/ManualSaveError"
import { ManualStepActions } from "@/features/event-overview/components/ManualApplicationForm/ManualStepActions"
import type { ManualTermOption } from "@/features/event-overview/lib/manual-application"

// Figma (Design system v2): #1562 / Potvrzení nad kapacitu / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-72547 · Mobil node-id=28474-72742
/** Shown only when a chosen term is full: the organizer confirms exceeding it or goes back. */
export function ManualCapacityStep({
  terms,
  figuresOf,
  isPending,
  isRefreshing,
  error,
  isConfirmed,
  onConfirmedChange,
  onCreate,
  onBack,
  onWaitlist,
}: {
  terms: ManualTermOption[]
  figuresOf: (termId: string) => OccupancyFigures | null
  isPending: boolean
  /** The occupancy is loading again, so the figures may be out of date. */
  isRefreshing: boolean
  error: Error | null
  isConfirmed: boolean
  onConfirmedChange: (isConfirmed: boolean) => void
  onCreate: () => void
  /** Back to the terms with nothing changed. */
  onBack: () => void
  /** Back to the terms with the participant waitlisted in the full ones. */
  onWaitlist: () => void
}) {
  const { t } = useTranslation(["eventOverview", "common"])
  return (
    <>
      {terms.map((term) => {
        const figures = figuresOf(term.id)
        const occupied = figures ? figures.confirmed + (figures.team ?? 0) : 0
        return (
          <Alert
            key={term.id}
            variant="destructive"
          >
            <TriangleAlert aria-hidden />
            <AlertTitle className="line-clamp-none">
              {t("manual.overCapacityTitle", { term: termTitle(term) })}
            </AlertTitle>
            {figures ? (
              <AlertDescription>
                {t("manual.overCapacityDescription", {
                  before: occupied,
                  capacity: figures.capacity,
                  after: occupied + 1,
                })}
              </AlertDescription>
            ) : null}
          </Alert>
        )
      })}
      <div className="flex items-center gap-3">
        <Checkbox
          id="confirm-over-capacity"
          disabled={isPending || isRefreshing}
          checked={isConfirmed}
          onCheckedChange={(checked) => onConfirmedChange(checked === true)}
        />
        <Label htmlFor="confirm-over-capacity">{t("manual.confirmOverCapacity")}</Label>
      </div>
      <ManualSaveError error={error} />
      <ManualStepActions>
        <Button
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={onBack}
        >
          {t("dialogStep.back", { ns: "common" })}
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={onWaitlist}
        >
          {t("manual.returnToWaitlist")}
        </Button>
        <PendingButton
          isPending={isPending}
          size="lg"
          disabled={!isConfirmed || isPending || isRefreshing}
          onClick={onCreate}
        >
          {t("manual.create")}
        </PendingButton>
      </ManualStepActions>
    </>
  )
}
