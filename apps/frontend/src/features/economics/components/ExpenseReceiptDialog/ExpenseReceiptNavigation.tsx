import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { ExpenseReceipt } from "@/features/economics/api/costs"

export function ExpenseReceiptNavigation({
  receipts,
  currentIndex,
  onSelect,
}: {
  receipts: ExpenseReceipt[]
  currentIndex: number
  onSelect: (id: string | undefined) => void
}) {
  const { t } = useTranslation("economics")
  return (
    <div className="flex items-center justify-between">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-9 font-semibold"
        disabled={currentIndex === 0}
        onClick={() => onSelect(receipts[currentIndex - 1]?.id)}
      >
        {t("receiptViewer.previous")}
      </Button>
      <p
        role="status"
        className="text-xs/4.5 font-medium text-muted-foreground"
      >
        {t("receiptViewer.position", { current: currentIndex + 1, total: receipts.length })}
      </p>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-9 font-semibold"
        disabled={currentIndex === receipts.length - 1}
        onClick={() => onSelect(receipts[currentIndex + 1]?.id)}
      >
        {t("receiptViewer.next")}
      </Button>
    </div>
  )
}
