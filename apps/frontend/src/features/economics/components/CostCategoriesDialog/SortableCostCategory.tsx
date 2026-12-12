import { useDraggable, useDroppable } from "@dnd-kit/core"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import type { CostCategory } from "@/features/economics/api/costs"

import { CategoryNameForm } from "./CategoryNameForm"
import { CostCategoryMoveMenu } from "./CostCategoryMoveMenu"
import { CostCategoryRow } from "./CostCategoryRow"

export function SortableCostCategory({
  category,
  isEditing,
  isBlocked,
  focusAction,
  onEdit,
  onRename,
  onRemove,
  moveUp,
  moveDown,
}: {
  category: CostCategory
  isEditing: boolean
  isBlocked: boolean
  focusAction?: "edit" | "remove"
  onEdit: () => void
  onRename: (name: string) => Promise<void>
  onRemove: () => void
  moveUp?: () => void
  moveDown?: () => void
}) {
  const { t } = useTranslation("economics")
  const isFixed = category.defaultKey === "OTHER"
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: category.id,
    disabled: isFixed || isBlocked,
  })
  const {
    setNodeRef: setDragRef,
    isDragging,
    transform,
    listeners,
  } = useDraggable({
    id: category.id,
    disabled: isFixed || isBlocked || isEditing || (!moveUp && !moveDown),
  })

  return (
    <li
      ref={setDropRef}
      className={cn("rounded-md", isOver && !isDragging && "bg-muted")}
    >
      {isEditing ? (
        <CategoryNameForm
          isInRow
          label={t("categories.editLabel", { name: category.name })}
          submitLabel={t("categories.save")}
          initialName={category.name}
          onSubmit={onRename}
        />
      ) : (
        <div
          ref={setDragRef}
          className={cn(
            "rounded-md",
            isDragging &&
              "pointer-events-none relative z-10 bg-background shadow-hard outline outline-border-strong",
          )}
          style={transform ? { transform: `translateY(${transform.y}px)` } : undefined}
        >
          <CostCategoryRow
            category={category}
            focusAction={focusAction}
            onEdit={onEdit}
            onRemove={onRemove}
            handle={
              isFixed ? undefined : (
                <CostCategoryMoveMenu
                  name={category.name}
                  isBlocked={isBlocked}
                  onPointerDown={(event) => {
                    listeners?.onPointerDown?.(event)
                  }}
                  moveUp={moveUp}
                  moveDown={moveDown}
                />
              )
            }
          />
        </div>
      )}
    </li>
  )
}
