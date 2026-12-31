import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react"

export function useLockedSectionPopover(isOffer: boolean) {
  const [isOpen, setIsOpen] = useState(false)
  const openedByHover = useRef(false)
  const isHeldOpen = useRef(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const overviewLink = useRef<HTMLAnchorElement>(null)

  useEffect(() => () => clearTimeout(closeTimer.current), [])

  function cancelClose() {
    clearTimeout(closeTimer.current)
  }

  function scheduleClose() {
    if (!openedByHover.current) return
    cancelClose()
    // Give the pointer time to cross the gap from the trigger to the popover.
    closeTimer.current = setTimeout(() => setIsOpen(false), 180)
  }

  function pinOpen() {
    cancelClose()
    openedByHover.current = false
  }

  const holdOpen = useCallback(() => {
    isHeldOpen.current = true
    return () => {
      isHeldOpen.current = false
    }
  }, [])

  function onOpenChange(isNextOpen: boolean) {
    if (!isNextOpen && isHeldOpen.current) return
    cancelClose()
    if (isNextOpen) openedByHover.current = false
    setIsOpen(isNextOpen)
  }

  return {
    isOpen,
    onOpenChange,
    holdOpen,
    overviewLink,
    triggerProps: {
      onPointerEnter(event: PointerEvent) {
        if (event.pointerType !== "mouse") return
        cancelClose()
        if (isOpen) return
        openedByHover.current = true
        setIsOpen(true)
      },
      onPointerLeave: scheduleClose,
      onClick(event: MouseEvent) {
        if (!isOpen || !openedByHover.current) return
        event.preventDefault()
        pinOpen()
        overviewLink.current?.focus()
      },
    },
    contentProps: {
      onClickCapture: isOffer ? pinOpen : undefined,
      onPointerEnter: cancelClose,
      onPointerLeave: scheduleClose,
      onOpenAutoFocus(event: Event) {
        if (isOffer && !openedByHover.current) return
        event.preventDefault()
        if (!openedByHover.current) overviewLink.current?.focus()
      },
      onCloseAutoFocus(event: Event) {
        if (openedByHover.current) event.preventDefault()
      },
    },
  }
}
