import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { isIsoDate } from "@/lib/date-input"

import { PeriodField } from "@/features/admin-fees/components/PeriodField"

type Props = {
  from: string
  to: string
  onFromChange: (value: string) => void
  onToChange: (value: string) => void
  /** The export button; on a phone it spans the width under the two dates. */
  action: ReactNode
}

/** The period of the overview: two dates side by side and the export. */
// Figma (Design system v2): Správce platformy · Poplatky za období · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-29357 (360 px: node-id=28319-33908)
export function PeriodBar({ from, to, onFromChange, onToChange, action }: Props) {
  const { t } = useTranslation("adminFees")
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end">
      <div className="grid grid-cols-2 gap-3 md:flex md:gap-4">
        <PeriodField
          label={t("from")}
          value={from}
          onChange={onFromChange}
          max={isIsoDate(to) ? to : undefined}
        />
        <PeriodField
          label={t("to")}
          value={to}
          onChange={onToChange}
          min={isIsoDate(from) ? from : undefined}
        />
      </div>
      <div className="md:ml-auto [&>button]:w-full md:[&>button]:w-auto">{action}</div>
    </div>
  )
}
