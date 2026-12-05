import { useCallback, useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react"

import { clockTime, interpolate, trackOffsets } from "@/features/program/lib/calendar"

export type ProgramRange = { date: string; startTime: string; endTime: string }

type PointerPosition = { clientX: number; clientY: number }
type Gesture = {
  id: number
  grid: HTMLDivElement
  date: string
  start: number
  startY: number
  pointer: PointerPosition
}
const STEP = 15
const DRAG_THRESHOLD = 5

export function useProgramRange(
  boundaries: number[],
  term: { startsOn: string; endsOn: string },
  onCreate?: (range: ProgramRange) => void,
) {
  const gesture = useRef<Gesture | null>(null)
  const [preview, setPreview] = useState<{
    range: ProgramRange
    top: number
    height: number
    phase: "dragging" | "released" | "cancelled"
  } | null>(null)

  const isEnabled = Boolean(onCreate)
  const cancel = useCallback(() => {
    if (!gesture.current) return
    gesture.current = null
    setPreview((current) => current && { ...current, phase: "cancelled" })
  }, [])
  const updateOnScroll = useEffectEvent(() => {
    const active = gesture.current
    if (active) update(active, active.pointer, true)
  })
  useEffect(() => {
    if (!isEnabled) return
    const scroll = () => updateOnScroll()
    function keyDown(event: KeyboardEvent) {
      if (event.key === "Escape") cancel()
    }
    window.addEventListener("keydown", keyDown)
    window.addEventListener("blur", cancel)
    window.addEventListener("scroll", scroll, true)
    return () => {
      window.removeEventListener("keydown", keyDown)
      window.removeEventListener("blur", cancel)
      window.removeEventListener("scroll", scroll, true)
    }
  }, [cancel, isEnabled])

  const isCancelled = preview?.phase === "cancelled"
  useEffect(() => {
    if (!isCancelled) return
    const timeout = window.setTimeout(() => setPreview(null), 150)
    return () => window.clearTimeout(timeout)
  }, [isCancelled])

  // 24:00 is a grid boundary, but the form stores only times within the day.
  const lastSlot = Math.min(boundaries.at(-1)!, 24 * 60 - STEP)
  function timeAt(y: number, offsets: number[]) {
    return Math.min(lastSlot, Math.round(interpolate(y, offsets, boundaries) / STEP) * STEP)
  }
  function cancelPointer(event: PointerEvent) {
    if (gesture.current?.id !== event.pointerId) return
    cancel()
  }
  function update(active: Gesture, { clientX, clientY }: PointerPosition, isDragging: boolean) {
    const { grid } = active
    // Hit-test the grid beneath overlays and within its scroll container.
    if (!onCreate || !document.elementsFromPoint(clientX, clientY).includes(grid)) {
      cancel()
      return
    }
    active.pointer = { clientX, clientY }
    const offsets = trackOffsets(grid)
    const y = clientY - grid.getBoundingClientRect().top
    const time = timeAt(y, offsets)
    if (Math.abs(y - active.startY) < DRAG_THRESHOLD || time === active.start) {
      setPreview(null)
      if (!isDragging) gesture.current = null
      return
    }
    const start = Math.min(time, active.start)
    const end = Math.max(time, active.start)
    const range = { date: active.date, startTime: clockTime(start), endTime: clockTime(end) }
    const top = interpolate(start, boundaries, offsets)
    setPreview({
      range,
      top,
      height: interpolate(end, boundaries, offsets) - top,
      phase: isDragging ? "dragging" : "released",
    })
    if (!isDragging) {
      gesture.current = null
      onCreate(range)
    }
  }

  return {
    preview,
    handlers: {
      onPointerDown(event: PointerEvent<HTMLDivElement>) {
        const grid = event.currentTarget
        const date = event.target instanceof HTMLElement ? event.target.dataset.programDay : null
        if (
          !onCreate ||
          gesture.current ||
          event.pointerType !== "mouse" ||
          event.button !== 0 ||
          !date ||
          date < term.startsOn ||
          date > term.endsOn
        ) {
          return
        }
        const offsets = trackOffsets(grid)
        if (offsets.length !== boundaries.length) return
        event.preventDefault()
        grid.setPointerCapture(event.pointerId)
        setPreview(null)
        const startY = event.clientY - grid.getBoundingClientRect().top
        const start = timeAt(startY, offsets)
        gesture.current = {
          id: event.pointerId,
          grid,
          date,
          start,
          startY,
          pointer: { clientX: event.clientX, clientY: event.clientY },
        }
      },
      onPointerMove(event: PointerEvent<HTMLDivElement>) {
        const active = gesture.current
        if (active?.id === event.pointerId) update(active, event, true)
      },
      onPointerUp(event: PointerEvent<HTMLDivElement>) {
        const active = gesture.current
        if (active?.id === event.pointerId) update(active, event, false)
      },
      onPointerCancel: cancelPointer,
      onLostPointerCapture: cancelPointer,
    },
  }
}
