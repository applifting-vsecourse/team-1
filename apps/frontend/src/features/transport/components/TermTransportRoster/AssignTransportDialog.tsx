import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

import {
  transportAssignmentPreviewQueryOptions,
  type TermTransportParticipant,
  type TransportSummary,
} from "@/features/transport/api/transport"
import { ExceededWarning } from "@/features/transport/components/ExceededWarning"

import { TransportChoice } from "./TransportChoice"

// Figma: Hromadné přiřazení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-35078 (360 px: 28352-63678)
export function AssignTransportDialog({
  eventId,
  termId,
  participants,
  options,
  isPending,
  error,
  onAssign,
  onReload,
  onClose,
}: {
  eventId: string
  termId: string
  participants: TermTransportParticipant[]
  options: TransportSummary[]
  isPending: boolean
  error: Error | null
  onAssign: (transportId: string) => void
  onReload: () => void
  onClose: () => void
}) {
  const { t } = useTranslation("transport")
  const [transportId, setTransportId] = useState("")
  // The failed write belongs to the ride it was sent for: choosing another one hides it.
  const [dismissedError, setDismissedError] = useState<Error | null>(null)
  // Nor does it concern the people left when a refresh drops someone it was sent for.
  const applicationIds = participants.map(({ applicationId }) => applicationId)
  const [sentIds, setSentIds] = useState<string[]>([])
  const option = options.find((item) => item.id === transportId)
  const added = participants.filter((participant) => participant.transportId !== transportId).length
  const preview = useQuery(
    transportAssignmentPreviewQueryOptions(eventId, termId, applicationIds, transportId),
  )
  const isErrorOutdated =
    error === dismissedError || (preview.isSuccess && applicationIds.join() !== sentIds.join())
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100dvh-3rem)] overflow-y-auto sm:max-w-lg"
      >
        <DialogTitle>{t("termRoster.assign")}</DialogTitle>
        <div>
          <p className="text-sm text-muted-foreground">
            {t("termRoster.selectedCount", { count: participants.length })}
          </p>
          <ul className="mt-2 max-h-32 overflow-y-auto">
            {participants.map(({ applicationId, name }) => (
              <li key={applicationId}>{name}</li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="bulk-transport">{t("choiceLabel")}</Label>
          <TransportChoice
            id="bulk-transport"
            // A ride deleted meanwhile leaves the placeholder.
            value={option?.id ?? ""}
            options={options}
            isDisabled={isPending}
            placeholder={t("choicePlaceholder")}
            onChange={(id) => {
              setTransportId(id)
              setDismissedError(error)
            }}
          />
        </div>
        {option && preview.data ? (
          <>
            <p className="text-sm text-muted-foreground">
              {t("termRoster.overwriteCount", { count: preview.data.replacedCount })}
            </p>
            <ExceededWarning count={preview.data.exceededBy} />
          </>
        ) : null}
        {option && preview.isError ? (
          <ErrorState
            title={t("loadFailed")}
            error={preview.error}
            onRetry={onReload}
          />
        ) : null}
        {/* No retry: a failed write refetches by itself and the submit button sends it again. */}
        {error && !isErrorOutdated ? (
          <ErrorState
            title={t("saveFailed")}
            error={error}
          />
        ) : null}
        <DialogFooter>
          <Button
            size="lg"
            variant="outline"
            disabled={isPending}
            onClick={onClose}
          >
            {t("cancel")}
          </Button>
          <PendingButton
            size="lg"
            isPending={isPending}
            disabled={
              !option ||
              !preview.data ||
              preview.isError ||
              preview.isFetching ||
              added === 0 ||
              isPending
            }
            onClick={() => {
              setSentIds(applicationIds)
              onAssign(transportId)
            }}
          >
            {t("termRoster.assign")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
