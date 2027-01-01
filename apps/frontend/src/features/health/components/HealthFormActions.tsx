import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"

type HealthFormActionsProps = {
  isStored: boolean
  isClosed: boolean
  isLocked: boolean
  canSave: boolean
  isPending: boolean
  hasPendingRequest: boolean
  onRequestChange: () => void
  onClose: () => Promise<void>
  onBack?: () => void
}

export function HealthFormActions({
  isStored,
  isClosed,
  isLocked,
  canSave,
  isPending,
  hasPendingRequest,
  onRequestChange,
  onClose,
  onBack,
}: HealthFormActionsProps) {
  const { t } = useTranslation(["health", "common"])

  return (
    <DialogFooter
      className={onBack ? "sm:*:flex-none" : "flex-col sm:justify-start sm:*:flex-none"}
    >
      {onBack ? (
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={onBack}
        >
          {t("common:dialogStep.back")}
        </Button>
      ) : null}
      {isClosed ? null : isLocked ? (
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="w-full sm:w-auto"
          disabled={hasPendingRequest}
          onClick={onRequestChange}
        >
          {t("requestChange")}
        </Button>
      ) : (
        <PendingButton
          isPending={isPending}
          type="submit"
          size="lg"
          className="w-full sm:w-auto"
          disabled={!canSave || isPending}
        >
          {t(isStored ? "requestSubmit" : "save")}
        </PendingButton>
      )}
      {onBack ? null : (
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={() => void onClose()}
        >
          {t("cancelChanges")}
        </Button>
      )}
    </DialogFooter>
  )
}
