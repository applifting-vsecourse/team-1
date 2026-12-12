import type { ComponentProps } from "react"
import { Slot } from "radix-ui"

export function LabelTooltipTarget({
  "data-state": _tooltipState,
  "data-slot": _tooltipSlot,
  onFocus,
  ...props
}: ComponentProps<typeof Slot.Root> & { "data-state"?: string; "data-slot"?: string }) {
  // Menu, select and toggle triggers need to keep their own state attributes.
  return (
    <Slot.Root
      {...props}
      onFocus={(event) => {
        const dialog = event.currentTarget.closest('[role="dialog"], [role="alertdialog"]')
        // Dialogs give focus to their first control on open. That focus must leave Escape
        // available to close the dialog, even when the first control is an icon button.
        if (!event.currentTarget.matches(":focus-visible")) return
        if (dialog && !dialog.contains(event.relatedTarget)) return
        onFocus?.(event)
      }}
    />
  )
}
