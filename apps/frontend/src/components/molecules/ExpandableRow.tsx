import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"

import { RowText } from "@/components/molecules/RowText"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"

type ExpandableRowProps = {
  title: ReactNode
  description?: ReactNode
  /** Badge and amount at the right (under the text on a phone); the chevron follows. */
  status?: ReactNode
  /** An independent action beside the disclosure control. */
  action?: ReactNode
  /** What the row opens to; without it the row is plain. */
  children?: ReactNode
  isOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

// A grid on a phone (text, then status under it, the chevron at the top right), one flex row from `sm`.
const rowLayout =
  "grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 text-left sm:flex sm:py-2"

/** A row that opens to its detail in place. The whole row is the button; the chevron turns up when open. */
export function ExpandableRow({
  title,
  description,
  status,
  action,
  children,
  isOpen,
  onOpenChange,
}: ExpandableRowProps) {
  const text = (
    <span className="col-start-1 min-w-0 sm:flex-1">
      <RowText
        title={title}
        description={description}
      />
    </span>
  )
  const statusCell = status ? (
    <span className="col-start-1 row-start-2 flex flex-wrap items-center gap-2 text-sm font-medium sm:row-start-1 sm:justify-end">
      {status}
    </span>
  ) : null

  const withAction = (row: ReactNode) =>
    action ? (
      <div className="flex items-start sm:items-center">
        <div className="min-w-0 flex-1">{row}</div>
        <div className="shrink-0 py-2 pr-4">{action}</div>
      </div>
    ) : (
      row
    )

  if (!children) {
    return withAction(
      <div className={rowLayout}>
        {text}
        {statusCell}
      </div>,
    )
  }
  return (
    <Collapsible
      className="group/row"
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      {withAction(
        <CollapsibleTrigger
          className={cn(
            rowLayout,
            "transition-colors hover:bg-action-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          )}
        >
          {text}
          {statusCell}
          <ChevronDown
            aria-hidden
            className="col-start-2 row-start-1 size-5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]/row:rotate-180"
          />
        </CollapsibleTrigger>,
      )}
      <CollapsibleContent className="px-4 pb-3">{children}</CollapsibleContent>
    </Collapsible>
  )
}
