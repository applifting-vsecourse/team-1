import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react"

import { clockTime, interpolate, trackOffsets } from "@/features/program/lib/calendar"

export type ProgramRange = { date: string; startTime: string; endTime: string }

type Gesture = { id: number; date: string; start: number; clientY: number }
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
  useEffect(() => {
    if (!isEnabled) return
    function keyDown(event: KeyboardEvent) {
      if (event.key === "Escape") cancel()
    }
    window.addEventListener("keydown", keyDown)
    window.addEventListener("blur", cancel)
    return () => {
      window.removeEventListener("keydown", keyDown)
      window.removeEventListener("blur", cancel)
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
  function update(event: PointerEvent<HTMLDivElement>, isDragging: boolean) {
    const active = gesture.current
    if (active?.id !== event.pointerId) return
    const grid = event.currentTarget
    const underPointer = document.elementFromPoint(event.clientX, event.clientY)
    if (!onCreate || underPointer?.closest("[data-program-day]")?.parentElement !== grid) {
      cancelPointer(event)
      return
    }
    const offsets = trackOffsets(grid)
    const y = event.clientY - grid.getBoundingClientRect().top
    const time = timeAt(y, offsets)
    if (Math.abs(event.clientY - active.clientY) < DRAG_THRESHOLD || time === active.start) {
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
        const start = timeAt(event.clientY - grid.getBoundingClientRect().top, offsets)
        gesture.current = { id: event.pointerId, date, start, clientY: event.clientY }
      },
      onPointerMove: (event: PointerEvent<HTMLDivElement>) => update(event, true),
      onPointerUp: (event: PointerEvent<HTMLDivElement>) => update(event, false),
      onPointerCancel: cancelPointer,
      onLostPointerCapture: cancelPointer,
    },
  }
}
