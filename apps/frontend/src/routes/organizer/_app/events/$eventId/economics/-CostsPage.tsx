import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { ListSkeleton } from "@/components/molecules/ListSkeleton"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { currentLanguage } from "@/i18n"

import { costOverviewQueryOptions } from "@/features/economics/api/costs"
import { CostCategoriesDialog } from "@/features/economics/components/CostCategoriesDialog/CostCategoriesDialog"
import { CostDialogs } from "@/features/economics/components/CostDialogs"
import { CostsActions } from "@/features/economics/components/CostsActions"
import { CostsEmptyState } from "@/features/economics/components/CostsEmptyState"
import { CostsLoadError } from "@/features/economics/components/CostsLoadError"
import { CostsOverviewList } from "@/features/economics/components/CostsOverviewList"
import { EconomicsViews } from "@/features/economics/components/EconomicsViews"
import { EventResultSummary } from "@/features/economics/components/EventResultSummary"
import { ALL_CATEGORIES, useCategoryFilter } from "@/features/economics/hooks/useCategoryFilter"
import { useCostActions } from "@/features/economics/hooks/useCostActions"
import { useIsDesktop } from "@/features/economics/hooks/useIsDesktop"
import { openers, TOOLBAR_MENU, type OpenCostDialog } from "@/features/economics/lib/cost-dialog"
import { returnFocus } from "@/features/economics/lib/focus"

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
  const { t } = useTranslation("economics")
  const query = useQuery(costOverviewQueryOptions(eventId, currentLanguage()))
  const isDesktop = useIsDesktop()
  const [dialog, setDialog] = useState<OpenCostDialog | null>(null)
  const [isManagingCategories, setIsManagingCategories] = useState(false)
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set())
  const overview = query.data
  const { selectedCategory, setCategoryId } = useCategoryFilter(overview)
  const reserve = overview?.reserve ?? null
  const { itemActions, reserveRows, setIsReserveOpen } = useCostActions({
    eventId,
    overview,
    onOpenDialog: setDialog,
  })
  const isEmpty =
    overview?.itemCount === 0 && overview.unassignedExpenses.expenses.length === 0 && !reserve
  const hasFailed = !overview && query.isError
  const isAddInEmptyState = isEmpty && isDesktop
  const open = () => {
    setDialog({ kind: "add" })
  }
  const setItemOpen = (itemId: string, isOpen: boolean) => {
    setOpenIds((ids) => {
      const next = new Set(ids)
      if (isOpen) next.add(itemId)
      else next.delete(itemId)
      return next
    })
  }
  // The dialogs have no trigger of their own, so the page says where the focus goes back to.
  const focusBack = (event: Event) => {
    event.preventDefault()
    returnFocus(dialog ? openers(dialog, isDesktop) : [])
  }

  const focusCategoriesOpener = (event: Event) => {
    event.preventDefault()
    returnFocus([isDesktop ? "[data-cost-categories]" : TOOLBAR_MENU])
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
          <CostsActions
            hasOverview={Boolean(overview)}
            hasReserve={Boolean(reserve)}
            hasAdd={!isAddInEmptyState}
            isDesktop={isDesktop}
            onAdd={open}
            onRecordExpense={() => {
              setDialog({ kind: "record", item: null, isFromToolbar: true })
            }}
            onManageCategories={() => {
              setIsManagingCategories(true)
            }}
            onAddReserve={() => {
              setDialog({ kind: "reserve" })
            }}
          />
        )}
      </div>
      {overview ? <EventResultSummary result={overview.result} /> : null}
      {/* Also above an overview that could not be reloaded: what it shows may be out of date. */}
      {query.isError ? (
        <CostsLoadError
          onRetry={() => {
            void query.refetch()
          }}
        />
      ) : null}
      {hasFailed ? null : !overview ? (
        <ListSkeleton label={t("loading")} />
      ) : isEmpty ? (
        <CostsEmptyState onAdd={isAddInEmptyState ? open : undefined} />
      ) : (
        <CostsOverviewList
          overview={overview}
          selectedCategory={selectedCategory}
          onCategoryChange={setCategoryId}
          reserve={reserveRows}
          openIds={openIds}
          onOpenChange={setItemOpen}
          actions={itemActions}
        />
      )}
      {dialog ? (
        <CostDialogs
          eventId={eventId}
          dialog={dialog}
          overview={overview}
          onChange={setDialog}
          onExpenseRecorded={(groupId) => {
            setItemOpen(groupId, true)
          }}
          onReserveDrawn={() => {
            // No category filter includes the reserve.
            setCategoryId(ALL_CATEGORIES)
            setIsReserveOpen(true)
          }}
          onReserveSaved={() => {
            setCategoryId(ALL_CATEGORIES)
          }}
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
