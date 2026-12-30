import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

import { type OtherTermOffer } from "@/features/events/components/room-assignment-terms"
import { RoomMoveTermDetails } from "@/features/events/components/RoomMoveTermDetails"

export function ExtraBedTermRow({
  id,
  label,
  kind,
  beds,
  isChecked,
  isDisabled,
  moveOffer,
  onChange,
}: {
  id: string
  label: string
  kind: "bed" | "free" | "missing"
  beds: number
  isChecked: boolean
  isDisabled: boolean
  moveOffer?: OtherTermOffer
  onChange: (id: string, checked: boolean) => void
}) {
  const { t } = useTranslation("events")
  const isOff = !isChecked && kind !== "missing"
  return (
    <li className="flex items-start gap-3">
      <Checkbox
        id={`extra-${id}`}
        checked={isChecked}
        disabled={isDisabled}
        onCheckedChange={(value) => onChange(id, value === true)}
      />
      <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-[1fr_auto] sm:gap-x-3">
        <Label
          htmlFor={`extra-${id}`}
          className="text-base font-normal sm:col-start-1 sm:row-start-1"
        >
          {label}
        </Label>
        <Badge
          variant={
            isOff || kind === "missing" ? "secondary" : kind === "bed" ? "warning" : "success"
          }
          className="justify-self-start sm:col-start-2 sm:row-start-1"
        >
          {t(
            isOff
              ? "extraBedDialog.badgeOff"
              : kind === "bed"
                ? "extraBedDialog.badgeBed"
                : kind === "free"
                  ? "extraBedDialog.badgeFree"
                  : "extraBedDialog.badgeSkipped",
          )}
        </Badge>
        <div className="text-sm text-muted-foreground sm:col-start-1 sm:row-start-2">
          <p>
            {kind === "bed"
              ? t("extraBedDialog.bedsNote", { beds })
              : kind === "free"
                ? t("extraBedDialog.freeNote")
                : t("extraBedDialog.missingNote")}
          </p>
          {moveOffer ? (
            <RoomMoveTermDetails
              offer={moveOffer}
              shouldShowCapacity={false}
            />
          ) : null}
        </div>
      </div>
    </li>
  )
}
