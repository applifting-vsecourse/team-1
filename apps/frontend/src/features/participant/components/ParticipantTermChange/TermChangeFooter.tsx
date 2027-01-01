import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"

import type { ChangeMode } from "@/features/participant/components/ParticipantTermChange/lib/change-impact"

export function TermChangeFooter({
  mode,
  isImmediate,
  isReady,
  isPending,
  canSubmit,
  onClose,
  onSubmit,
}: {
  mode: ChangeMode
  isImmediate: boolean
  /** The options are loaded, so there is something to submit. */
  isReady: boolean
  isPending: boolean
  canSubmit: boolean
  onClose: () => void
  onSubmit: () => void
}) {
  const { t } = useTranslation("participant")
  return (
    <DialogFooter className="flex-row gap-2">
      <Button
        variant="ghost"
        size="lg"
        className="flex-1"
        disabled={isPending}
        onClick={onClose}
      >
        {t("change.discard")}
      </Button>
      {isReady ? (
        <PendingButton
          isPending={isPending}
          size="lg"
          className="flex-2"
          variant={mode === "cancel" && isImmediate ? "destructive" : "default"}
          disabled={!canSubmit || isPending}
          onClick={onSubmit}
        >
          {t(
            isPending
              ? "change.saving"
              : !isImmediate
                ? "change.requestSubmit"
                : mode === "cancel"
                  ? "change.confirmCancel"
                  : "change.confirmChange",
          )}
        </PendingButton>
      ) : null}
    </DialogFooter>
  )
}
