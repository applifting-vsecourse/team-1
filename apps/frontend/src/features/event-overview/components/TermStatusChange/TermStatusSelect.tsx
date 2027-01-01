import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type { TermStatus } from "@/features/event-overview/api/termStatus"

export function TermStatusSelect({
  statuses,
  value,
  hasDebt,
  hasPayments,
  isPending,
  onChange,
}: {
  statuses: TermStatus[]
  value: TermStatus
  /** Confirming the term leaves something to pay. */
  hasDebt: boolean
  hasPayments: boolean
  isPending: boolean
  onChange: (status: TermStatus) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="term-status">{t("termStatus.newStatus")}</Label>
      <Select
        value={value}
        disabled={isPending}
        onValueChange={(next) => onChange(next as TermStatus)}
      >
        <SelectTrigger
          id="term-status"
          className="h-12 w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {statuses.map((status) => (
            <SelectItem
              key={status}
              value={status}
            >
              {t(
                status === "CONFIRMED" && hasPayments
                  ? hasDebt
                    ? "termStatus.confirmedWithDebt"
                    : "termStatus.confirmedPaid"
                  : `termStatus.state.${status}`,
              )}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
