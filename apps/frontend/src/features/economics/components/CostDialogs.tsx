import type { CostOverview } from "@/features/economics/api/costs"
import { CostItemDialog } from "@/features/economics/components/CostItemDialog/CostItemDialog"
import { DeleteCostItemDialog } from "@/features/economics/components/DeleteCostItemDialog"
import { DeleteExpenseDialog } from "@/features/economics/components/DeleteExpenseDialog"
import { DeleteReserveDialog } from "@/features/economics/components/DeleteReserveDialog"
import { ExpenseDialog } from "@/features/economics/components/ExpenseDialog/ExpenseDialog"
import { ReserveDialog } from "@/features/economics/components/ReserveDialog"
import { itemDeletion, type OpenCostDialog } from "@/features/economics/lib/cost-dialog"
import { UNASSIGNED_EXPENSES } from "@/features/economics/lib/expense"

/** The dialog of the cost list that is open: an item, an expense or the reserve, saved or deleted. */
export function CostDialogs({
  eventId,
  dialog,
  overview,
  onChange,
  onExpenseRecorded,
  onReserveDrawn,
  onReserveSaved,
  onCloseAutoFocus,
}: {
  eventId: string
  dialog: OpenCostDialog
  overview: CostOverview | undefined
  onChange: (dialog: OpenCostDialog | null) => void
  /** Id of the group the new expense went to. */
  onExpenseRecorded: (groupId: string) => void
  onReserveDrawn: () => void
  onReserveSaved: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const reserve = overview?.reserve ?? null
  const close = () => {
    onChange(null)
  }
  if (dialog.kind === "delete") {
    return (
      <DeleteCostItemDialog
        eventId={eventId}
        item={dialog.item}
        reserve={reserve}
        onClose={close}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    )
  }
  if (dialog.kind === "record" || dialog.kind === "editExpense") {
    return (
      <ExpenseDialog
        eventId={eventId}
        item={dialog.item}
        expense={dialog.kind === "editExpense" ? dialog.expense : undefined}
        availableItems={
          dialog.kind === "record" && dialog.isFromToolbar
            ? // A closed item takes no expense until it is reopened (D-212).
              overview?.categories.flatMap(({ items }) => items.filter((item) => !item.closed))
            : undefined
        }
        reserve={reserve}
        isFromReserve={dialog.kind === "record" && dialog.isFromReserve}
        onRecorded={(itemId, isFromReserve) => {
          if (isFromReserve) onReserveDrawn()
          else onExpenseRecorded(itemId ?? UNASSIGNED_EXPENSES)
        }}
        onDelete={
          dialog.kind === "editExpense"
            ? () => {
                onChange({ ...dialog, kind: "deleteExpense" })
              }
            : undefined
        }
        onClose={close}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    )
  }
  if (dialog.kind === "deleteExpense") {
    return (
      <DeleteExpenseDialog
        eventId={eventId}
        itemId={dialog.item?.id ?? null}
        expense={dialog.expense}
        onClose={close}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    )
  }
  if (dialog.kind === "deleteReserve") {
    return (
      <DeleteReserveDialog
        eventId={eventId}
        reserve={dialog.reserve}
        hasDraws={reserve?.id === dialog.reserve.id && reserve.expenses.length > 0}
        onClose={close}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    )
  }
  if (dialog.kind === "reserve") {
    return (
      <ReserveDialog
        eventId={eventId}
        original={dialog.reserve}
        hasReserve={Boolean(reserve)}
        onSaved={onReserveSaved}
        onClose={close}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    )
  }
  return (
    <CostItemDialog
      eventId={eventId}
      item={dialog.kind === "edit" ? dialog.item : undefined}
      onDelete={
        dialog.kind === "edit"
          ? () => {
              onChange(itemDeletion(overview, dialog.item))
            }
          : undefined
      }
      onClose={close}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  )
}
