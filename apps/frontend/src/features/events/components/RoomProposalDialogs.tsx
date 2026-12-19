import { useId, useState } from "react"
import { AlertTriangle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DialogSummary, DialogSummaryItem } from "@/components/molecules/DialogSummary"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"

type Bed = { room: AssignmentRoom; number: number }

// Figma: #621 Upravit přiřazení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28047-27774
// Mobile: 28047-28221.
export function EditProposalDialog({
  name,
  beds,
  onClose,
  onApply,
}: {
  name: string
  beds: Bed[]
  onClose: () => void
  onApply: (roomId: string) => void
}) {
  const { t } = useTranslation("events")
  const id = useId()
  const [bedKey, setBedKey] = useState<string | null>(null)
  const key = (bed: Bed) => `${bed.room.id}:${bed.number}`
  const chosen = beds.find((bed) => key(bed) === bedKey)
  const groups: { title: string; beds: Bed[] }[] = [
    {
      title: t("roomProposal.femaleRooms"),
      beds: beds.filter((bed) => bed.room.gender === "FEMALE"),
    },
    { title: t("roomProposal.maleRooms"), beds: beds.filter((bed) => bed.room.gender === "MALE") },
    { title: t("roomProposal.sharedRooms"), beds: beds.filter((bed) => bed.room.gender === null) },
  ].filter((group) => group.beds.length > 0)
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <DialogContent className="sm:max-w-160">
        <DialogHeader>
          <DialogTitle>{t("roomProposal.editTitle")}</DialogTitle>
        </DialogHeader>
        <DialogDescription className="text-base">
          {t("roomProposal.editDescription", { name })}
        </DialogDescription>
        {groups.length > 0 ? (
          <RadioGroup
            value={bedKey ?? ""}
            onValueChange={setBedKey}
            className="gap-4"
            aria-label={t("roomProposal.freeBeds")}
          >
            {groups.map((group, index) => (
              <div
                key={group.title}
                role="group"
                aria-labelledby={`${id}-group-${index}`}
                className="flex flex-col gap-3"
              >
                <p
                  id={`${id}-group-${index}`}
                  className="font-semibold"
                >
                  {group.title}
                </p>
                {group.beds.map((bed) => (
                  <div
                    key={key(bed)}
                    className="flex items-center gap-3"
                  >
                    <RadioGroupItem
                      id={`${id}-bed-${key(bed)}`}
                      value={key(bed)}
                    />
                    <Label
                      htmlFor={`${id}-bed-${key(bed)}`}
                      className="min-h-control flex-1 text-base font-normal"
                    >
                      {t("roomProposal.bed", { room: bed.room.name, number: bed.number })}
                    </Label>
                  </div>
                ))}
              </div>
            ))}
          </RadioGroup>
        ) : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              size="lg"
            >
              {t("roomProposal.editCancel")}
            </Button>
          </DialogClose>
          <Button
            type="button"
            size="lg"
            disabled={!chosen}
            onClick={() => chosen && onApply(chosen.room.id)}
          >
            {t("roomProposal.editApply")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type ProposalSummary = { assigned: number; moves: number; unplaced: number; wishes: number }

// Figma: Uložit rozdělení po zveřejnění · varování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28126-26613 (360 px: 28126-27088)
// Figma: Uložit rozdělení s přesuny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28136-34466 (mobile 28136-34983)
// Figma: #621 Uložit rozdělení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28041-19883
// Figma: #621 Zahodit návrh · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28047-26179
// Mobile: 28041-20348 (save), 28047-26618 (discard).
export function ConfirmProposalDialog({
  summary,
  isPending = false,
  isPublished = false,
  error,
  onClose,
  onConfirm,
}: {
  summary?: ProposalSummary
  isPending?: boolean
  isPublished?: boolean
  error?: Error | null
  onClose: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation("events")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className={
          isPublished
            ? "max-sm:top-auto max-sm:bottom-4 max-sm:translate-y-0 sm:max-w-160"
            : "sm:max-w-160"
        }
        closeButtonDisabled={isPending}
        {...(summary ? { "aria-describedby": undefined } : {})}
      >
        <DialogHeader>
          <DialogTitle>
            {t(summary ? "roomProposal.saveTitle" : "roomProposal.discardTitle")}
          </DialogTitle>
        </DialogHeader>
        {summary && isPublished ? (
          <div className="flex flex-col gap-4">
            <Alert variant="warning">
              <AlertTriangle aria-hidden />
              <AlertTitle className="text-base font-semibold">
                {t("roomProposal.publishedTitle")}
              </AlertTitle>
              <AlertDescription className="text-foreground">
                {t("roomProposal.publishedDescription")}
              </AlertDescription>
            </Alert>
            <p>{t("roomProposal.publishedSummary", summary)}</p>
          </div>
        ) : summary ? (
          <div className="flex flex-col gap-4">
            <DialogSummary>
              <DialogSummaryItem label={t("roomProposal.saveAssignments")}>
                {t("roomProposal.saveParticipants", { count: summary.assigned })}
              </DialogSummaryItem>
              {summary.moves > 0 ? (
                <DialogSummaryItem label={t("roomProposal.moves")}>
                  {summary.moves}
                </DialogSummaryItem>
              ) : null}
              <DialogSummaryItem label={t("roomProposal.saveNoBed")}>
                {t("roomProposal.saveParticipants", { count: summary.unplaced })}
              </DialogSummaryItem>
            </DialogSummary>
            <dl className="rounded-lg bg-wash p-4">
              <DialogSummaryItem label={t("roomProposal.saveWishes")}>
                {t("roomProposal.saveWishesCount", { count: summary.wishes })}
              </DialogSummaryItem>
            </dl>
          </div>
        ) : (
          <DialogDescription>{t("roomProposal.discardDescription")}</DialogDescription>
        )}
        {error ? (
          <ErrorState
            title={t("roomProposal.saveFailed")}
            error={error}
          />
        ) : null}
        <DialogFooter>
          <Button
            variant="outline"
            size="lg"
            disabled={isPending}
            onClick={onClose}
          >
            {t(isPublished ? "roomProposal.publishedBack" : "roomProposal.back")}
          </Button>
          <PendingButton
            isPending={isPending}
            type="button"
            size="lg"
            variant={summary ? "default" : "destructive"}
            onClick={onConfirm}
          >
            {t(summary ? "roomProposal.save" : "roomProposal.discard")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
