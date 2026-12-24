import { useRef } from "react"
import { CircleX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ListSkeleton } from "@/components/molecules/ListSkeleton"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"

import { CategoryNameForm } from "@/features/economics/components/CostCategoriesDialog/CategoryNameForm"
import { useCostCategories } from "@/features/economics/components/CostCategoriesDialog/hooks/useCostCategories"

import { CostCategoryList } from "./CostCategoryList"
import { useCostCategoryOrder } from "./hooks/useCostCategoryOrder"

// The dialog may be scrolled down to the row that was refused.
const showInView = (element: HTMLDivElement | null) => {
  element?.scrollIntoView?.({ block: "nearest" })
}

/**
 * The cost categories of the event: add, rename and remove. „Other“ stays as it is (D-230). A
 * category with a cost item is not removed; the dialog says which item uses it.
 */
// Figma (Design system v2): #957 Nákladové kategorie · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-251511 (360 px: node-id=28339-252019)
// Figma (Design system v2): #823 Dialog · Kategorie nákladů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-150803 (360 px: node-id=27782-154417)
// Figma (Design system v2): #823 Úprava a duplicitní název · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-151077 (360 px: node-id=27782-154600)
// Figma (Design system v2): #823 Kategorii nejde odebrat · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-151357 (360 px: node-id=27782-154789) — loading and a failed load are not drawn
export function CostCategoriesDialog({
  eventId,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation(["economics", "common"])
  const {
    query,
    isRemoving,
    refusal,
    setRefusal,
    editingId,
    focus,
    add,
    edit,
    cancelEditing,
    rename,
    remove,
  } = useCostCategories(eventId)
  const { categories, announcement, isReordering, move } = useCostCategoryOrder(
    eventId,
    query.data,
    setRefusal,
  )

  const isDragging = useRef(false)

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isRemoving) onClose()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="gap-4 sm:max-w-120"
        onCloseAutoFocus={onCloseAutoFocus}
        onEscapeKeyDown={(event) => {
          // The drag cancels itself on this Escape; the dialog stays open.
          if (isDragging.current) {
            event.preventDefault()
            return
          }
          // Escape leaves the renamed row first.
          if (!editingId) return
          event.preventDefault()
          cancelEditing()
        }}
      >
        <DialogTitle className="text-xl/7">{t("categories.title")}</DialogTitle>
        {refusal ? (
          <Alert
            key={refusal}
            ref={showInView}
            variant="destructive"
          >
            <CircleX aria-hidden />
            <AlertTitle className="font-normal">{refusal}</AlertTitle>
          </Alert>
        ) : null}
        {query.isError ? (
          <div className="flex flex-col items-start gap-3">
            <Alert variant="destructive">
              <CircleX aria-hidden />
              <AlertTitle>{t("categories.loadFailed")}</AlertTitle>
            </Alert>
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                void query.refetch()
              }}
            >
              {t("common:state.retry")}
            </Button>
          </div>
        ) : null}
        {categories ? (
          // Nothing else changes while a removal is being sent.
          <fieldset
            inert={isRemoving}
            className="flex min-w-0 flex-col gap-4"
          >
            <span
              className="sr-only"
              role="status"
            >
              {announcement}
            </span>
            <CostCategoryList
              categories={categories}
              editingId={editingId}
              isBlocked={isRemoving || isReordering}
              focus={focus}
              edit={edit}
              rename={rename}
              remove={remove}
              move={move}
              onDragChange={(isNowDragging) => {
                isDragging.current = isNowDragging
              }}
            />
            <CategoryNameForm
              label={t("categories.newLabel")}
              placeholder={t("categories.newPlaceholder")}
              submitLabel={t("categories.add")}
              onSubmit={add}
            />
          </fieldset>
        ) : query.isError ? null : (
          <ListSkeleton label={t("loading")} />
        )}
        <p className="text-xs font-medium text-muted-foreground">{t("categories.scope")}</p>
        <DialogFooter className="sm:*:flex-none">
          <DialogClose asChild>
            <Button
              variant="outline"
              size="lg"
              className="text-base font-semibold"
            >
              {t("common:close")}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
