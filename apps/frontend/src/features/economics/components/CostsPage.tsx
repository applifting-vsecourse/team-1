import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { CircleX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ListSkeleton } from "@/components/molecules/ListSkeleton"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { currentLanguage } from "@/i18n"

import { costOverviewQueryOptions, type ListedCostItem } from "@/features/economics/api/costs"
import { CostItemDialog } from "@/features/economics/components/CostItemDialog"
import { CostList } from "@/features/economics/components/CostList"
import { DeleteCostItemDialog } from "@/features/economics/components/DeleteCostItemDialog"
import { returnFocus } from "@/features/economics/lib/focus"

type OpenDialog = { kind: "add" } | { kind: "edit" | "delete"; item: ListedCostItem }

/**
 * Economics → Costs: the planned cost items of an event by category. V1 and S1 add their views
 * next to „Costs“.
 */
// Figma (Design system v2): #814 Náklady · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27769-124257; prázdný stav 27775-21797 / 27775-22008, načítání 27775-22129 / 27775-22346, chyba 27775-22473 / 27775-22684
export function CostsPage({ eventId }: { eventId: string }) {
  const { t } = useTranslation(["economics", "common"])
  const query = useQuery(costOverviewQueryOptions(eventId, currentLanguage()))
  const [dialog, setDialog] = useState<OpenDialog | null>(null)
  const overview = query.data
  const isEmpty = overview?.itemCount === 0
  const hasFailed = !overview && query.isError
  const open = () => {
    setDialog({ kind: "add" })
  }
  const close = () => {
    setDialog(null)
  }
  // The dialogs have no trigger of their own, so the page says where the focus goes back to.
  const itemId = dialog && dialog.kind !== "add" ? dialog.item.id : undefined
  const focusBack = (event: Event) => {
    event.preventDefault()
    returnFocus(itemId)
  }

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("title")} />
      <SectionHeader
        isTitleHidden
        title={t("title")}
      />
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <ViewToggleGroup
          value="costs"
          aria-label={t("views.label")}
        >
          <ViewToggleGroupItem value="costs">{t("views.costs")}</ViewToggleGroupItem>
        </ViewToggleGroup>
        {isEmpty || hasFailed ? null : (
          <Button
            data-cost-add
            size="lg"
            className="text-base font-semibold max-md:w-full"
            onClick={open}
          >
            {t("add")}
          </Button>
        )}
      </div>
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
            <Button
              data-cost-add
              size="lg"
              className="h-12 w-full"
              onClick={open}
            >
              {t("add")}
            </Button>
          }
          // The section and the component each have their inset (24 px; vertically 64 / 32 + 24).
          className="mx-auto w-full max-w-102 px-12 py-14 md:px-6 md:py-22"
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {t("itemCount", { total: overview.itemCount })}
          </p>
          <CostList
            overview={overview}
            onEdit={(item) => {
              setDialog({ kind: "edit", item })
            }}
            onDelete={(item) => {
              setDialog({ kind: "delete", item })
            }}
          />
        </>
      )}
      {dialog?.kind === "delete" ? (
        <DeleteCostItemDialog
          eventId={eventId}
          item={dialog.item}
          onClose={close}
          onCloseAutoFocus={focusBack}
        />
      ) : dialog ? (
        <CostItemDialog
          eventId={eventId}
          item={dialog.kind === "edit" ? dialog.item : undefined}
          onDelete={
            dialog.kind === "edit"
              ? () => {
                  setDialog({ kind: "delete", item: dialog.item })
                }
              : undefined
          }
          onClose={close}
          onCloseAutoFocus={focusBack}
        />
      ) : null}
    </div>
  )
}
