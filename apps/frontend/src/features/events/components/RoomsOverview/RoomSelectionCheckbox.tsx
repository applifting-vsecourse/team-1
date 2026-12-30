import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { LabelTooltip } from "@/components/ui/label-tooltip"

export function RoomSelectionCheckbox({
  name,
  isOccupied,
  isSelected,
  onChange,
}: {
  name: string
  isOccupied: boolean
  isSelected: boolean
  onChange: (isChecked: boolean) => void
}) {
  const { t } = useTranslation("events")
  const label = t("rooms.bulkRemove.selectRoom", { name })
  const checkbox = (
    <Checkbox
      aria-label={label}
      checked={isSelected}
      disabled={isOccupied}
      className={isOccupied ? "pointer-events-none" : undefined}
      onCheckedChange={(checked) => onChange(checked === true)}
    />
  )
  if (!isOccupied) return checkbox
  const reason = t("rooms.bulkRemove.occupied")
  return (
    <LabelTooltip
      label={reason}
      className="hidden md:block"
    >
      <span
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The disabled checkbox cannot expose its reason on keyboard focus.
        tabIndex={0}
        aria-label={`${label}. ${reason}`}
        className="block rounded-checkbox outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
      >
        {checkbox}
      </span>
    </LabelTooltip>
  )
}
