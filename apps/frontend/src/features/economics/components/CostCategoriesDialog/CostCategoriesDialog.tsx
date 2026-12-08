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
import { CostCategoryRemoval } from "@/features/economics/components/CostCategoriesDialog/CostCategoryRemoval"
import { CostCategoryRow } from "@/features/economics/components/CostCategoriesDialog/CostCategoryRow"
import { useCostCategories } from "@/features/economics/components/CostCategoriesDialog/hooks/useCostCategories"

// The dialog may be scrolled down to the row that was refused.
const showInView = (element: HTMLDivElement | null) => {
  element?.scrollIntoView?.({ block: "nearest" })
}

/**
 * The cost categories of the event's organization: add, rename and remove. „Other“ stays as it is
 * (D-230). A category with a cost item is not removed; the dialog says which item uses it.
 */
// Figma (Design system v2): #823 Dialog · Kategorie nákladů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-150803 (360 px: node-id=27782-154417)
// Figma (Design system v2): #823 Úprava a duplicitní název · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-151077 (360 px: node-id=27782-154600)
// Figma (Design system v2): #823 Kategorii nejde odebrat · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-151357 (360 px: node-id=27782-154789) — loading and a failed load are not drawn
export function CostCategoriesDialog({
  eventId,
  organizationName,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  organizationName?: string
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation(["economics", "common"])
  const {
    query,
    removing,
    isRemoving,
    refusal,
    editingId,
    focus,
    add,
    edit,
    cancelEditing,
    rename,
    remove,
    cancelRemoval,
    confirmRemoval,
  } = useCostCategories(eventId)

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
          // Escape leaves the confirmation or the renamed row first.
          if (!removing && !editingId) return
          event.preventDefault()
          if (!removing) cancelEditing()
          else if (!isRemoving) cancelRemoval()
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
        {query.data ? (
          // Nothing else changes while a removal is being sent.
          <fieldset
            inert={isRemoving}
            className="flex min-w-0 flex-col gap-4"
          >
            <ul className="flex flex-col gap-1">
              {query.data.map((category) => (
                <li key={category.id}>
                  {category.id === editingId ? (
                    <CategoryNameForm
                      isInRow
                      label={t("categories.editLabel", { name: category.name })}
                      submitLabel={t("categories.save")}
                      initialName={category.name}
                      onSubmit={(name) => rename(category, name)}
                    />
                  ) : category.id === removing?.id ? (
                    <CostCategoryRemoval
                      category={category}
                      isPending={isRemoving}
                      onCancel={cancelRemoval}
                      onConfirm={() => {
                        void confirmRemoval()
                      }}
                    />
                  ) : (
                    <CostCategoryRow
                      category={category}
                      focusAction={focus?.id === category.id ? focus.action : undefined}
                      onEdit={() => {
                        edit(category.id)
                      }}
                      onRemove={() => {
                        void remove(category)
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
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
        {organizationName ? (
          <p className="text-xs font-medium text-muted-foreground">
            {/* A name such as „z. s.“ brings the full stop of the sentence with it. */}
            {t("categories.scope", { organization: organizationName.replace(/\.$/, "") })}
          </p>
        ) : null}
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
