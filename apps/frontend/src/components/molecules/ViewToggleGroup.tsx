import { useEffect, useRef, type ComponentProps } from "react"

import { ToggleGroup } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"

// Importers outside this folder still take the item from here.
export { ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroupItem"

type GroupProps = Omit<
  Extract<ComponentProps<typeof ToggleGroup>, { type: "single" }>,
  "type" | "spacing" | "variant" | "className"
>

// Brand look A (specimen, Záložka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27538-3708):
// pills; the active view is the nav A marker (nav-active surface, Semi Bold ink, 20 × 3 orange underline), the others
// show a hairline on hover. No lift. One row; on a phone a short segment scrolls sideways, a segment that
// can't fit (`isGrid`) becomes a two-column grid below lg, the odd last item across the row; a label longer
// than its column wraps instead of running into the next one
// (https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27923-126659).
export function ViewToggleGroup({
  className,
  isGrid = false,
  ...props
}: GroupProps & {
  /** Classes of the scroll strip around the group (e.g. its share of a toolbar row). */
  className?: string
  /** Below `lg` a two-column grid instead of a strip that scrolls — for views that never fit a phone. */
  isGrid?: boolean
}) {
  const strip = useRef<HTMLDivElement>(null)

  // The selected view is always in sight, also when it is further right than a phone shows.
  useEffect(() => {
    const element = strip.current
    const selected = element?.querySelector<HTMLElement>('[data-state="on"]')
    if (!element || !selected || element.scrollWidth <= element.clientWidth) return
    const right = selected.offsetLeft + selected.offsetWidth
    if (selected.offsetLeft < element.scrollLeft) element.scrollLeft = selected.offsetLeft
    else if (right > element.scrollLeft + element.clientWidth) {
      element.scrollLeft = right - element.clientWidth
    }
  }, [props.value])

  return (
    // One row that scrolls sideways and never wraps (DESIGN.md, list filters on a phone); the 4 px
    // padding keeps the focus outline inside the strip.
    <div
      ref={strip}
      className={cn("-m-1 max-w-full min-w-0 overflow-x-auto p-1", className)}
    >
      <ToggleGroup
        {...props}
        type="single"
        variant="default"
        spacing={1}
        className={cn(
          "w-max flex-nowrap justify-start",
          isGrid &&
            "max-lg:grid max-lg:w-full max-lg:grid-cols-2 max-lg:*:justify-center max-lg:*:text-center max-lg:*:whitespace-normal max-lg:[&>*:last-child:nth-child(odd)]:col-span-2",
        )}
      />
    </div>
  )
}
