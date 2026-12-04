import { Activity, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CircleX, Pencil, Trash2 } from "lucide-react"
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
import { currentLanguage } from "@/i18n"

import {
  createCostCategory,
  refreshCostCategories,
  renameCostCategory,
} from "@/features/economics/api/categories"
import { costCategoriesQueryOptions, type CostCategory } from "@/features/economics/api/costs"
import { CategoryNameForm } from "@/features/economics/components/CategoryNameForm"
import { DeleteCostCategoryDialog } from "@/features/economics/components/DeleteCostCategoryDialog"

const rowAction = "size-9 text-muted-foreground"
// One function for every render, so each runs only when its element appears.
const takeFocus = (control: HTMLButtonElement | null) => {
  control?.focus()
}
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
  const { t } = useTranslation(["economics", "common", "errors"])
  const client = useQueryClient()
  const query = useQuery(costCategoriesQueryOptions(eventId, currentLanguage()))
  const [removing, setRemoving] = useState<CostCategory>()
  const [refusal, setRefusal] = useState<string>()
  // The renamed row, and the control that gets the focus when its row or this dialog comes back.
  const [row, setRow] = useState<{
    editingId?: string
    /** Tells one opening of a row from a later one of the same category. */
    opening?: number
    focus?: { id: string; action: "edit" | "remove" }
  }>({})
  const { editingId, opening, focus } = row
  // Counts what the organizer does, so a late answer does not act over a newer action.
  const lastAction = useRef(0)

  const save = async (change: Promise<void>) => {
    lastAction.current++
    setRefusal(undefined)
    try {
      await change
    } finally {
      // Also after a refused change: the list may be out of date.
      await refreshCostCategories(client)
    }
  }
  // A save that ends after a row was opened again, this or another, leaves that opening alone.
  const stopEditing = (ended: number | undefined) => {
    setRow((current) =>
      current.editingId && current.opening === ended
        ? { focus: { id: current.editingId, action: "edit" } }
        : current,
    )
  }
  const remove = async ({ id, usedBy }: CostCategory) => {
    const action = ++lastAction.current
    setRow((current) => ({ ...current, focus: { id, action: "remove" } }))
    setRefusal(undefined)
    let category = query.data?.find((candidate) => candidate.id === id)
    if (usedBy) {
      // The item may be gone since the list was loaded.
      const { data, isError } = await query.refetch()
      if (isError || action !== lastAction.current) return
      category = data?.find((candidate) => candidate.id === id)
    }
    if (!category) return
    if (category.usedBy) {
      setRefusal(t("errors:COST_CATEGORY_IN_USE", { category: category.name, ...category.usedBy }))
      return
    }
    setRemoving(category)
  }

  return (
    <>
      {removing ? (
        <DeleteCostCategoryDialog
          eventId={eventId}
          category={removing}
          onClose={(reason) => {
            setRefusal(reason)
            setRemoving(undefined)
          }}
        />
      ) : null}
      {/* Hidden, not unmounted, under the confirmation: drafts and a pending save stay. */}
      <Activity mode={removing ? "hidden" : "visible"}>
        <Dialog
          open
          onOpenChange={(isOpen) => {
            if (!isOpen) onClose()
          }}
        >
          <DialogContent
            aria-describedby={undefined}
            className="gap-4 sm:max-w-120"
            onCloseAutoFocus={onCloseAutoFocus}
            onEscapeKeyDown={(event) => {
              // Escape leaves the renamed row first.
              if (!editingId) return
              event.preventDefault()
              stopEditing(opening)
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
              <>
                <ul className="flex flex-col gap-1">
                  {query.data.map((category) => (
                    <li key={category.id}>
                      {category.id === editingId ? (
                        <CategoryNameForm
                          isInRow
                          label={t("categories.editLabel", { name: category.name })}
                          submitLabel={t("categories.save")}
                          initialName={category.name}
                          onSubmit={async (name) => {
                            if (name !== category.name) {
                              await save(renameCostCategory(eventId, category.id, name))
                            }
                            stopEditing(opening)
                          }}
                        />
                      ) : (
                        <div className="flex min-h-9 items-center gap-2">
                          <span className="min-w-0 flex-1 text-sm wrap-anywhere">
                            {category.name}
                          </span>
                          {category.defaultKey === "OTHER" ? null : (
                            <div className="flex">
                              <Button
                                ref={
                                  focus?.id === category.id && focus.action === "edit"
                                    ? takeFocus
                                    : undefined
                                }
                                variant="ghost"
                                size="icon"
                                className={rowAction}
                                aria-label={t("categories.edit", { name: category.name })}
                                title={t("categories.edit", { name: category.name })}
                                onClick={() => {
                                  setRefusal(undefined)
                                  setRow({ editingId: category.id, opening: ++lastAction.current })
                                }}
                              >
                                <Pencil aria-hidden />
                              </Button>
                              <Button
                                ref={
                                  focus?.id === category.id && focus.action === "remove"
                                    ? takeFocus
                                    : undefined
                                }
                                variant="ghost"
                                size="icon"
                                className={rowAction}
                                aria-label={t("categories.remove", { name: category.name })}
                                title={t("categories.remove", { name: category.name })}
                                onClick={() => {
                                  void remove(category)
                                }}
                              >
                                <Trash2 aria-hidden />
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                <CategoryNameForm
                  label={t("categories.newLabel")}
                  placeholder={t("categories.newPlaceholder")}
                  submitLabel={t("categories.add")}
                  onSubmit={(name) => save(createCostCategory(eventId, name))}
                />
              </>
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
      </Activity>
    </>
  )
}
