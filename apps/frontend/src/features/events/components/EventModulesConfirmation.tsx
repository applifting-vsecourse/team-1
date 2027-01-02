import { useQuery } from "@tanstack/react-query"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { EventModule } from "@/lib/event-modules"

import type { EventFeePreview } from "@/features/events/api/event-fee"
import { eventQueryOptions } from "@/features/events/api/events"
import { EventModulesFeeChange } from "@/features/events/components/EventModulesFeeChange"

// Figma (Design system v2): Zapnutí modulů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-106994 (360 px: 28384-107380; více modulů: 28384-107725 / 28384-108116)
export function EventModulesConfirmation({
  modules,
  eventId,
  preview,
  previewError,
  saveError,
  isPending,
  onRetryPreview,
  onConfirm,
  onClose,
  onRestoreFocus,
}: {
  modules: EventModule[]
  eventId: string
  preview?: EventFeePreview
  previewError: Error | null
  saveError: Error | null
  isPending: boolean
  onRetryPreview: () => void
  onConfirm: () => void
  onClose: () => void
  onRestoreFocus: () => void
}) {
  const { t } = useTranslation("events")
  // Only a detail read after this dialog opened can account for a first application on another device.
  const detail = useQuery({ ...eventQueryOptions(eventId), refetchOnMount: "always" })
  const isLocked =
    detail.isFetchedAfterMount && !detail.error ? detail.data?.modulesLocked : undefined
  const loadError = detail.error ?? previewError
  const [first, ...rest] = modules
  if (!first) return null
  const isMultiple = rest.length > 0

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        closeButtonDisabled={isPending}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onRestoreFocus()
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {isMultiple
              ? t("modules.confirm.titleMultiple", { count: modules.length })
              : t("modules.confirm.titleSingle", { name: t(`modules.${first}.name`) })}
          </DialogTitle>
        </DialogHeader>
        {isLocked !== undefined && (
          <Alert
            variant="warning"
            role="note"
          >
            <TriangleAlert aria-hidden />
            <AlertTitle className="font-semibold">
              {isLocked
                ? t(
                    isMultiple
                      ? "modules.confirm.warningMultiple"
                      : "modules.confirm.warningSingle",
                  )
                : t("modules.confirm.canDisable")}
            </AlertTitle>
            <DialogDescription className="col-start-2 text-sm">
              {t(isLocked ? "modules.confirm.reason" : "modules.confirm.lockAfterApplication")}
            </DialogDescription>
          </Alert>
        )}
        {loadError ? (
          <ErrorState
            title={t("fee.card.loadFailed")}
            error={loadError}
            onRetry={detail.error ? () => void detail.refetch() : onRetryPreview}
          />
        ) : preview && isLocked !== undefined ? (
          <EventModulesFeeChange
            modules={modules}
            preview={preview}
          />
        ) : (
          <LoadingState />
        )}
        {saveError ? (
          <ErrorState
            title={t("modules.saveFailed")}
            error={saveError}
          />
        ) : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button
              size="lg"
              variant="outline"
              disabled={isPending}
            >
              {t("modules.confirm.cancel")}
            </Button>
          </DialogClose>
          <PendingButton
            size="lg"
            isPending={isPending}
            disabled={isLocked === undefined || !preview || Boolean(loadError)}
            onClick={onConfirm}
          >
            {t(isMultiple ? "modules.confirm.enableMultiple" : "modules.confirm.enableSingle")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
