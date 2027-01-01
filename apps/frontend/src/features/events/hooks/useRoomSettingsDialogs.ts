import { useRef, useState } from "react"

import type { Room, RoomMode } from "@/features/events/api/rooms"

export type RoomSettingsDialog =
  | { kind: "add" | "copy" }
  | { kind: "edit" | "extraBeds" | "delete"; room: Room }
  | { kind: "mode"; targetMode: RoomMode }

/** Which dialog of the room settings is open, and the button that gets the focus back after it. */
export function useRoomSettingsDialogs() {
  const trigger = useRef<HTMLButtonElement>(null)
  const [dialog, setDialog] = useState<RoomSettingsDialog | null>(null)
  const rememberTrigger = (button: HTMLButtonElement | null) => {
    trigger.current = button
  }
  return {
    dialog,
    rememberTrigger,
    open: (next: RoomSettingsDialog, button: HTMLButtonElement | null) => {
      rememberTrigger(button)
      setDialog(next)
    },
    /** From one dialog to another; the focus still returns to the button that opened the first. */
    replace: setDialog,
    close: () => setDialog(null),
    restoreFocus: (event: Event) => {
      const button = trigger.current
      if (!button?.isConnected) return
      event.preventDefault()
      if (!document.activeElement?.closest('[role="dialog"][data-state="open"]')) button.focus()
    },
  }
}
