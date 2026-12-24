import { useState } from "react"

import type { ExpenseReceipt } from "@/features/economics/api/costs"

import { ExpenseReceiptDownload } from "./ExpenseReceiptDownload"
import { ExpenseReceiptNavigation } from "./ExpenseReceiptNavigation"
import { ExpenseReceiptPreview } from "./ExpenseReceiptPreview"

export function ExpenseReceiptViewer({
  eventId,
  expenseId,
  receipts,
}: {
  eventId: string
  expenseId: string
  receipts: ExpenseReceipt[]
}) {
  const [selectedId, setSelectedId] = useState<string>()
  const currentIndex = Math.max(
    0,
    receipts.findIndex(({ id }) => id === selectedId),
  )
  const receipt = receipts[currentIndex]
  if (!receipt) return null
  return (
    <>
      {" "}
      <ExpenseReceiptPreview
        key={receipt.id}
        eventId={eventId}
        expenseId={expenseId}
        receiptId={receipt.id}
        fileName={receipt.fileName}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <p className="min-w-0 text-xs/4.5 font-medium wrap-anywhere text-muted-foreground">
          {receipt.fileName}
        </p>
        <ExpenseReceiptDownload
          key={receipt.id}
          eventId={eventId}
          expenseId={expenseId}
          receiptId={receipt.id}
        />
      </div>
      {receipts.length > 1 ? (
        <ExpenseReceiptNavigation
          receipts={receipts}
          currentIndex={currentIndex}
          onSelect={setSelectedId}
        />
      ) : null}
    </>
  )
}
