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
import { EventModulesFeeChange } from "@/features/events/components/EventModulesFeeChange"

// Figma (Design system v2): Zapnutí modulů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-106994 (360 px: 28384-107380; více modulů: 28384-107725 / 28384-108116)
export function EventModulesConfirmation({
  modules,
  modulesLocked,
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
  modulesLocked: boolean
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
        <Alert
          variant="warning"
          role="note"
        >
          <TriangleAlert aria-hidden />
          <AlertTitle className="font-semibold">
            {modulesLocked
              ? t(isMultiple ? "modules.confirm.warningMultiple" : "modules.confirm.warningSingle")
              : t("modules.confirm.canDisable")}
          </AlertTitle>
          <DialogDescription className="col-start-2 text-sm">
            {t(modulesLocked ? "modules.confirm.reason" : "modules.confirm.lockAfterApplication")}
          </DialogDescription>
        </Alert>
        {previewError ? (
          <ErrorState
            title={t("fee.card.loadFailed")}
            error={previewError}
            onRetry={onRetryPreview}
          />
        ) : preview ? (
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
            disabled={!preview || Boolean(previewError)}
            onClick={onConfirm}
          >
            {t(isMultiple ? "modules.confirm.enableMultiple" : "modules.confirm.enableSingle")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
