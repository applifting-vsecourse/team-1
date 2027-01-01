import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DialogStep } from "@/components/molecules/DialogStep"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useRepeatedPressGuard } from "@/hooks/useRepeatedPressGuard"

import { CopyRoomsReviewStep } from "@/features/events/components/CopyRoomsDialog/CopyRoomsReviewStep"
import { CopyRoomsSourceStep } from "@/features/events/components/CopyRoomsDialog/CopyRoomsSourceStep"
import {
  useCopyRoomsDialog,
  type CopyRoomsDialogProps,
} from "@/features/events/components/CopyRoomsDialog/hooks/useCopyRoomsDialog"

export type { CopyTerm } from "@/features/events/components/CopyRoomsDialog/hooks/useCopyRoomsDialog"

// Figma v2: Zkopírovat pokoje do termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28356-4838
// 360 px: 28356-5073; Kontrola: 28356-5211, 28356-5439.
export function CopyRoomsDialog(props: CopyRoomsDialogProps) {
  const { t } = useTranslation(["events", "common"])
  const cancelRef = useRef<HTMLButtonElement>(null)
  const state = useCopyRoomsDialog(props)
  const pressGuard = useRepeatedPressGuard()
  const {
    isReviewing,
    sourceId,
    source,
    sourceCount,
    sourceTerm,
    hasTargetRooms,
    isReady,
    isReplacing,
    collidingNames,
    isPending,
    error,
    goBack,
    advance,
  } = state
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) props.onClose()
      }}
    >
      <DialogContent
        onCloseAutoFocus={props.onCloseAutoFocus}
        className="max-sm:p-5 sm:max-w-160 max-sm:[&_[data-slot=dialog-close]]:top-8 max-sm:[&_[data-slot=dialog-close]]:right-5"
        closeButtonDisabled={isPending}
        onPointerDownOutside={pressGuard.onPointerDownOutside}
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          cancelRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("rooms.copy.title")}</DialogTitle>
        </DialogHeader>
        <DialogStep
          step={isReviewing ? 2 : 1}
          total={2}
          title={t(isReviewing ? "rooms.copy.stepReview" : "rooms.copy.stepSource")}
        />
        <div className="flex min-w-0 flex-col gap-4">
          {!isReviewing ? <CopyRoomsSourceStep state={state} /> : null}
          {sourceId && source.isPending ? (
            <p
              role="status"
              className="text-sm text-muted-foreground"
            >
              {t("common:state.loading")}
            </p>
          ) : null}
          {source.isError ? (
            <ErrorState
              title={t("rooms.loadFailed")}
              error={source.error}
              onRetry={() => void source.refetch()}
            />
          ) : null}
          {source.data && sourceCount === 0 ? <p>{t("rooms.copy.emptySource")}</p> : null}
          {isReviewing && isReady && sourceTerm ? (
            <CopyRoomsReviewStep
              state={state}
              sourceTerm={sourceTerm}
            />
          ) : null}
        </div>
        {error ? (
          <ErrorState
            title={t("rooms.saveFailed")}
            error={error}
          />
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="lg"
            ref={cancelRef}
            disabled={isPending}
            onClick={(event) => {
              // The second click of a double click must not close the first step.
              if (event.detail <= 1) {
                pressGuard.remember(event)
                goBack()
              }
            }}
          >
            {t(isReviewing ? "common:dialogStep.back" : "common:dialogStep.cancel")}
          </Button>
          <PendingButton
            isPending={isPending}
            size="lg"
            variant={isReviewing && isReplacing ? "destructive" : "default"}
            disabled={!isReady || source.isError || (isReviewing && collidingNames.length > 0)}
            onClick={(event) => {
              if (event.detail <= 1) advance()
            }}
          >
            {!isReviewing
              ? t("common:dialogStep.next")
              : !hasTargetRooms
                ? t("rooms.copy.emptyConfirm")
                : isReplacing
                  ? t("rooms.copy.replaceConfirm")
                  : t("rooms.copy.addConfirm", { count: sourceCount })}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
