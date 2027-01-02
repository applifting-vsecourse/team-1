import { useId, useState } from "react"
import { useTranslation } from "react-i18next"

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
import { NightlyRoomIcon } from "@/features/events/components/NightlyRoomIcon"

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
                    {bed.room.gender && <NightlyRoomIcon gender={bed.room.gender} />}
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
