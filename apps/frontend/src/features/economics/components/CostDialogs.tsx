import type { CostOverview } from "@/features/economics/api/costs"
import { CostItemDialog } from "@/features/economics/components/CostItemDialog/CostItemDialog"
import { DeleteCostItemDialog } from "@/features/economics/components/DeleteCostItemDialog"
import { DeleteExpenseDialog } from "@/features/economics/components/DeleteExpenseDialog"
import { ExpenseDialog } from "@/features/economics/components/ExpenseDialog/ExpenseDialog"
import type { OpenCostDialog } from "@/features/economics/lib/cost-dialog"
import { UNASSIGNED_EXPENSES } from "@/features/economics/lib/expense"

/** The dialog of the cost list that is open: an item or an expense, saved or deleted. */
export function CostDialogs({
  eventId,
  dialog,
  categories,
  onChange,
  onExpenseRecorded,
  onCloseAutoFocus,
}: {
  eventId: string
  dialog: OpenCostDialog
  categories: CostOverview["categories"] | undefined
  onChange: (dialog: OpenCostDialog | null) => void
  /** Id of the group the new expense went to. */
  onExpenseRecorded: (groupId: string) => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const close = () => {
    onChange(null)
  }
  if (dialog.kind === "delete") {
    return (
      <DeleteCostItemDialog
        eventId={eventId}
        item={dialog.item}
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
              categories?.flatMap(({ items }) => items.filter((item) => !item.closed))
            : undefined
        }
        onRecorded={(itemId) => {
          onExpenseRecorded(itemId ?? UNASSIGNED_EXPENSES)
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
  return (
    <CostItemDialog
      eventId={eventId}
      item={dialog.kind === "edit" ? dialog.item : undefined}
      onDelete={
        dialog.kind === "edit"
          ? () => {
              onChange({ kind: "delete", item: dialog.item })
            }
          : undefined
      }
      onClose={close}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  )
}
