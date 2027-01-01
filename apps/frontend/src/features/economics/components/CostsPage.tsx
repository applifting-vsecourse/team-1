import { useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { CircleX, Settings2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ListSkeleton } from "@/components/molecules/ListSkeleton"
import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { currentLanguage } from "@/i18n"

import {
  costOverviewQueryOptions,
  type Expense,
  type ListedCostItem,
  type OriginalReserve,
} from "@/features/economics/api/costs"
import { AddReserveMenu } from "@/features/economics/components/AddReserveMenu"
import { CostCategoriesDialog } from "@/features/economics/components/CostCategoriesDialog/CostCategoriesDialog"
import { CostItemDialog } from "@/features/economics/components/CostItemDialog"
import { CostList } from "@/features/economics/components/CostList"
import { DeleteCostItemDialog } from "@/features/economics/components/DeleteCostItemDialog"
import { DeleteExpenseDialog } from "@/features/economics/components/DeleteExpenseDialog"
import { DeleteReserveDialog } from "@/features/economics/components/DeleteReserveDialog"
import { EconomicsViews } from "@/features/economics/components/EconomicsViews"
import { EventResultSummary } from "@/features/economics/components/EventResultSummary"
import { ExpenseDialog } from "@/features/economics/components/ExpenseDialog"
import { ReserveDialog } from "@/features/economics/components/ReserveDialog"
import { useCostClosing } from "@/features/economics/hooks/useCostClosing"
import { useIsDesktop } from "@/features/economics/hooks/useIsDesktop"
import { UNASSIGNED_EXPENSES } from "@/features/economics/lib/expense"
import { returnFocus } from "@/features/economics/lib/focus"

const ALL_CATEGORIES = "all"
const toolbarMenu = '[data-cost-toolbar] button[aria-haspopup="menu"]'

type OpenDialog =
  | { kind: "add" }
  | { kind: "edit" | "delete"; item: ListedCostItem }
  | {
      kind: "record"
      item: ListedCostItem | null
      isFromToolbar?: boolean
      isFromReserve?: boolean
    }
  | { kind: "reserve"; reserve?: OriginalReserve }
  | { kind: "deleteReserve"; reserve: OriginalReserve }
  | { kind: "editExpense" | "deleteExpense"; item: ListedCostItem | null; expense: Expense }

/** The controls the focus goes back to after a dialog, the first one that is still there. */
const openers = (dialog: OpenDialog, isDesktop: boolean): string[] => {
  if (dialog.kind === "add") return []
  if (dialog.kind === "reserve" || dialog.kind === "deleteReserve") {
    return ["[data-reserve-menu]", toolbarMenu]
  }
  if (dialog.kind === "record" && dialog.isFromReserve) {
    return ["[data-reserve-record]", "[data-reserve-menu]"]
  }
  if ("expense" in dialog && dialog.expense.fromReserve) {
    const action = dialog.kind === "editExpense" ? "data-cost-expense" : "data-cost-expense-delete"
    return [`[${action}="${dialog.expense.id}"]`, "[data-reserve-menu]"]
  }
  if (!dialog.item) {
    const toolbar = isDesktop ? "[data-expense-toolbar]" : toolbarMenu
    if (!("expense" in dialog)) {
      return dialog.kind === "record" && dialog.isFromToolbar
        ? [toolbar]
        : ["[data-expense-unassigned-menu]", "[data-expense-unassigned]", toolbar]
    }
    const action = dialog.kind === "editExpense" ? "data-cost-expense" : "data-cost-expense-delete"
    return [`[${action}="${dialog.expense.id}"]`, "[data-expense-unassigned]", toolbar]
  }
  const item = `[data-cost-item="${dialog.item.id}"]`
  if (dialog.kind === "edit" || dialog.kind === "delete") return [item]
  const record = `[data-cost-record="${dialog.item.id}"]`
  if (!("expense" in dialog)) return [record, item]
  const control = dialog.kind === "editExpense" ? "data-cost-expense" : "data-cost-expense-delete"
  return [`[${control}="${dialog.expense.id}"]`, record, item]
}

// Figma (Design system v2): #814 Náklady · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27769-124257; prázdný stav 27775-21797 / 27775-22008, načítání 27775-22129 / 27775-22346, chyba 27775-22473 / 27775-22684
// Figma (Design system v2): #825 Náklady · filtr podle kategorie · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-153140 (360 px: node-id=27782-155840)
export function CostsPage({
  onShowIncome,
  eventId,
  onShowResult,
  onShowScenarios,
}: {
  onShowIncome: () => void
  eventId: string
  onShowResult: () => void
  onShowScenarios: () => void
}) {
  const { t } = useTranslation(["economics", "common"])
  const query = useQuery(costOverviewQueryOptions(eventId, currentLanguage()))
  const isDesktop = useIsDesktop()
  const [dialog, setDialog] = useState<OpenDialog | null>(null)
  const [isManagingCategories, setIsManagingCategories] = useState(false)
  const manageCategories = () => {
    setIsManagingCategories(true)
  }
  const [isReserveOpen, setIsReserveOpen] = useState(false)
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set())
  const [categoryId, setCategoryId] = useState(ALL_CATEGORIES)
  const filterTrigger = useRef<HTMLButtonElement>(null)
  const closing = useCostClosing(eventId)
  const overview = query.data
  const reserve = overview?.reserve ?? null
  const selectedCategory = overview?.categories.find((category) => category.id === categoryId)
  // Reset when the selected category no longer has items or expenses.
  if (overview && categoryId !== ALL_CATEGORIES && !selectedCategory) {
    setCategoryId(ALL_CATEGORIES)
  }
  const selectedTotal = selectedCategory
    ? {
        plan: selectedCategory.plan,
        paid: selectedCategory.paid,
        forecast: selectedCategory.forecast,
      }
    : undefined
  const isEmpty =
    overview?.itemCount === 0 && overview.unassignedExpenses.expenses.length === 0 && !reserve
  const hasFailed = !overview && query.isError
  const isAddInEmptyState = isEmpty && isDesktop
  const open = () => {
    setDialog({ kind: "add" })
  }
  const openExpense = () => {
    setDialog({ kind: "record", item: null, isFromToolbar: true })
  }
  const addReserve = () => {
    setDialog({ kind: "reserve" })
  }
  const listedItems = () =>
    overview?.categories.flatMap(({ id, name, items }) =>
      items.map((item) => ({ ...item, categoryId: id, categoryName: name })),
    ) ?? []
  const openItemDeletion = (target: ListedCostItem) => {
    // An expense may have moved between the item and the reserve while the edit form was open.
    const item = listedItems().find(({ id }) => id === target.id)
    setDialog(item ? { kind: "delete", item } : null)
  }
  const setItemOpen = (itemId: string, isOpen: boolean) => {
    setOpenIds((ids) => {
      const next = new Set(ids)
      if (isOpen) next.add(itemId)
      else next.delete(itemId)
      return next
    })
  }
  const close = () => {
    setDialog(null)
  }
  // The dialogs have no trigger of their own, so the page says where the focus goes back to.
  const focusBack = (event: Event) => {
    event.preventDefault()
    returnFocus(dialog ? openers(dialog, isDesktop) : [])
  }

  const focusCategoriesOpener = (event: Event) => {
    event.preventDefault()
    returnFocus([isDesktop ? "[data-cost-categories]" : toolbarMenu])
  }

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("title")} />
      <SectionHeader
        isTitleHidden
        title={t("title")}
      />
      <div
        data-cost-toolbar
        className="flex flex-col gap-6 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between"
      >
        <EconomicsViews
          view="costs"
          onChange={(view) => {
            if (view === "income") return onShowIncome()
            if (view === "result") onShowResult()
            else onShowScenarios()
          }}
        />
        {hasFailed ? null : (
          <SectionActions
            hasDesktopMenu={!reserve}
            secondary={
              overview ? (
                <>
                  <Button
                    data-expense-toolbar
                    variant="outline"
                    size="lg"
                    onClick={openExpense}
                  >
                    {t("expense.record")}
                  </Button>
                  <Button
                    data-cost-categories
                    variant="outline"
                    size="lg"
                    onClick={manageCategories}
                  >
                    <Settings2 aria-hidden />
                    {t("categories.manage")}
                  </Button>
                </>
              ) : null
            }
            primary={
              isAddInEmptyState ? (
                <AddReserveMenu onAdd={addReserve} />
              ) : (
                <Button
                  data-cost-add
                  size="lg"
                  onClick={open}
                >
                  {t("add")}
                </Button>
              )
            }
            menu={
              overview && !isAddInEmptyState && (!isDesktop || !reserve) ? (
                <>
                  {!isDesktop ? (
                    <>
                      <DropdownMenuItem
                        className={sectionMenuItemClassName}
                        onSelect={openExpense}
                      >
                        {t("expense.record")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className={sectionMenuItemClassName}
                        onSelect={manageCategories}
                      >
                        {t("categories.manage")}
                      </DropdownMenuItem>
                    </>
                  ) : null}
                  {!reserve ? (
                    <DropdownMenuItem
                      className={sectionMenuItemClassName}
                      onSelect={addReserve}
                    >
                      {t("reserve.add")}
                    </DropdownMenuItem>
                  ) : null}
                </>
              ) : null
            }
          />
        )}
      </div>
      {overview ? <EventResultSummary result={overview.result} /> : null}
      {/* Also above an overview that could not be reloaded: what it shows may be out of date. */}
      {query.isError ? (
        <div className="flex flex-col items-start gap-3">
          <Alert
            variant="destructive"
            className="border-border-strong"
          >
            <CircleX aria-hidden />
            <AlertTitle className="text-base/6 font-semibold">{t("loadFailed")}</AlertTitle>
          </Alert>
          <Button
            variant="outline"
            size="xl"
            className="px-5"
            onClick={() => {
              void query.refetch()
            }}
          >
            {t("state.retry", { ns: "common" })}
          </Button>
        </div>
      ) : null}
      {hasFailed ? null : !overview ? (
        <ListSkeleton label={t("loading")} />
      ) : isEmpty ? (
        <EmptyState
          title={t("empty.title")}
          message={t("empty.message")}
          action={
            isAddInEmptyState ? (
              <Button
                data-cost-add
                size="lg"
                className="h-12 w-full"
                onClick={open}
              >
                {t("add")}
              </Button>
            ) : undefined
          }
          // The section and the component each have their inset (24 px; vertically 64 + 24 on desktop).
          className="mx-auto w-full max-w-102 px-12 py-12 md:px-6 md:py-22"
        />
      ) : (
        <>
          <div className="flex flex-col items-start gap-2 lg:flex-row lg:items-center lg:gap-3">
            <Select
              value={selectedCategory?.id ?? ALL_CATEGORIES}
              onValueChange={setCategoryId}
            >
              <ToolbarSelectTrigger
                ref={filterTrigger}
                label={t("categoryFilter.label")}
                isAll={!selectedCategory}
              />
              <SelectContent>
                <SelectItem value={ALL_CATEGORIES}>
                  {t("toolbarSelect.all", { ns: "common" })}
                </SelectItem>
                {overview.categories.map((category) => (
                  <SelectItem
                    key={category.id}
                    value={category.id}
                  >
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedCategory ? (
              <Button
                variant="ghost"
                size="sm"
                className="h-9 font-semibold"
                onClick={() => {
                  setCategoryId(ALL_CATEGORIES)
                  filterTrigger.current?.focus()
                }}
              >
                {t("categoryFilter.clear")}
              </Button>
            ) : null}
          </div>
          {selectedCategory ? null : (
            <p className="text-sm text-muted-foreground">
              {t("itemCount", { total: overview.itemCount })}
            </p>
          )}
          <CostList
            categories={selectedCategory ? [selectedCategory] : overview.categories}
            unassignedExpenses={
              !selectedCategory || selectedCategory.id === overview.unassignedExpenses.categoryId
                ? overview.unassignedExpenses
                : undefined
            }
            total={selectedTotal ?? overview.total}
            isFiltered={Boolean(selectedCategory)}
            reserve={
              reserve && !selectedCategory
                ? {
                    reserve,
                    items: listedItems(),
                    isOpen: isReserveOpen,
                    onOpenChange: setIsReserveOpen,
                    actions: {
                      eventId,
                      onDraw: () => {
                        setDialog({ kind: "record", item: null, isFromReserve: true })
                      },
                      onEdit: () => {
                        setDialog({ kind: "reserve", reserve })
                      },
                      onDelete: () => {
                        setDialog({
                          kind: "deleteReserve",
                          reserve: { id: reserve.id, amount: reserve.amount },
                        })
                      },
                      onSetClosed: (isClosed) => {
                        closing.mutate({ reserve, isClosed })
                      },
                      onEditExpense: (item, expense) => {
                        setDialog({ kind: "editExpense", item, expense })
                      },
                      onDeleteExpense: (item, expense) => {
                        setDialog({ kind: "deleteExpense", item, expense })
                      },
                    },
                  }
                : undefined
            }
            openIds={openIds}
            onOpenChange={setItemOpen}
            actions={{
              eventId,
              onRecord: (item) => {
                setDialog({ kind: "record", item })
              },
              onEdit: (item) => {
                setDialog({ kind: "edit", item })
              },
              onDelete: openItemDeletion,
              onSetClosed: (item, isClosed) => {
                closing.mutate({ item, isClosed })
              },
              onEditExpense: (item, expense) => {
                setDialog({ kind: "editExpense", item, expense })
              },
              onDeleteExpense: (item, expense) => {
                setDialog({ kind: "deleteExpense", item, expense })
              },
            }}
          />
        </>
      )}
      {dialog?.kind === "delete" ? (
        <DeleteCostItemDialog
          eventId={eventId}
          item={dialog.item}
          reserve={reserve}
          onClose={close}
          onCloseAutoFocus={focusBack}
        />
      ) : dialog?.kind === "record" || dialog?.kind === "editExpense" ? (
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
            if (isFromReserve) {
              // No category filter includes the reserve.
              setCategoryId(ALL_CATEGORIES)
              setIsReserveOpen(true)
            } else setItemOpen(itemId ?? UNASSIGNED_EXPENSES, true)
          }}
          onDelete={
            dialog.kind === "editExpense"
              ? () => {
                  setDialog({ ...dialog, kind: "deleteExpense" })
                }
              : undefined
          }
          onClose={close}
          onCloseAutoFocus={focusBack}
        />
      ) : dialog?.kind === "deleteExpense" ? (
        <DeleteExpenseDialog
          eventId={eventId}
          itemId={dialog.item?.id ?? null}
          expense={dialog.expense}
          onClose={close}
          onCloseAutoFocus={focusBack}
        />
      ) : dialog?.kind === "deleteReserve" ? (
        <DeleteReserveDialog
          eventId={eventId}
          reserve={dialog.reserve}
          hasDraws={reserve?.id === dialog.reserve.id && reserve.expenses.length > 0}
          onClose={close}
          onCloseAutoFocus={focusBack}
        />
      ) : dialog?.kind === "reserve" ? (
        <ReserveDialog
          eventId={eventId}
          original={dialog.reserve}
          hasReserve={Boolean(reserve)}
          onSaved={() => {
            setCategoryId(ALL_CATEGORIES)
          }}
          onClose={close}
          onCloseAutoFocus={focusBack}
        />
      ) : dialog ? (
        <CostItemDialog
          eventId={eventId}
          item={dialog.kind === "edit" ? dialog.item : undefined}
          onDelete={dialog.kind === "edit" ? () => openItemDeletion(dialog.item) : undefined}
          onClose={close}
          onCloseAutoFocus={focusBack}
        />
      ) : null}
      {isManagingCategories ? (
        <CostCategoriesDialog
          eventId={eventId}
          onClose={() => {
            setIsManagingCategories(false)
          }}
          onCloseAutoFocus={focusCategoriesOpener}
        />
      ) : null}
    </div>
  )
}
