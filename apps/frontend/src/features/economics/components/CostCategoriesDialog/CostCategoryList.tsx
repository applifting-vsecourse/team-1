import { DndContext, PointerSensor, pointerWithin, useSensor } from "@dnd-kit/core"

import type { CostCategory } from "@/features/economics/api/costs"

import { SortableCostCategory } from "./SortableCostCategory"

const silence = () => undefined

// Figma (Design system v2): #957 Přetahování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-253383
export function CostCategoryList({
  categories,
  editingId,
  isBlocked,
  focus,
  edit,
  rename,
  remove,
  move,
  onDragChange,
}: {
  categories: CostCategory[]
  editingId?: string
  isBlocked: boolean
  focus?: { id: string; action: "edit" | "remove" }
  edit: (id: string) => void
  rename: (category: CostCategory, name: string) => Promise<void>
  remove: (category: CostCategory) => Promise<void>
  move: (id: string, targetId: string) => Promise<void>
  onDragChange: (isDragging: boolean) => void
}) {
  const pointer = useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  const movable = categories.filter((category) => category.defaultKey !== "OTHER")
  const moveTo = (id: string, target: CostCategory | undefined) =>
    target
      ? () => {
          void move(id, target.id)
        }
      : undefined

  return (
    <DndContext
      sensors={[pointer]}
      collisionDetection={pointerWithin}
      accessibility={{
        // Pointer-only drag. Keyboard and assistive technology use the move menu and its status.
        announcements: {
          onDragStart: silence,
          onDragOver: silence,
          onDragEnd: silence,
          onDragCancel: silence,
        },
      }}
      onDragStart={() => onDragChange(true)}
      onDragCancel={() => onDragChange(false)}
      onDragEnd={({ active, over }) => {
        onDragChange(false)
        if (over) void move(String(active.id), String(over.id))
      }}
    >
      <ul className="flex flex-col gap-1">
        {categories.map((category, index) => (
          <SortableCostCategory
            key={category.id}
            category={category}
            isEditing={category.id === editingId}
            isBlocked={isBlocked}
            focusAction={focus?.id === category.id ? focus.action : undefined}
            onEdit={() => {
              edit(category.id)
            }}
            onRename={(name) => rename(category, name)}
            onRemove={() => {
              void remove(category)
            }}
            moveUp={moveTo(category.id, movable[index - 1])}
            moveDown={moveTo(category.id, movable[index + 1])}
          />
        ))}
      </ul>
    </DndContext>
  )
}
