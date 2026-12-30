import { act, fireEvent, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { ProgramBlock, TermProgram } from "@/features/program/api/program"
import { useMovedBlockFocus } from "@/features/program/hooks/useMovedBlockFocus"

const block = {
  id: "b1",
  date: "2027-07-14",
  startTime: "10:00",
  endTime: "11:00",
} as ProgramBlock
const programWith = (date: string) => [{ blocks: [{ ...block, date }] }] as unknown as TermProgram[]
const loaded = programWith(block.date)
const stale = programWith("2027-07-13")

afterEach(() => {
  document.body.replaceChildren()
})

describe("useMovedBlockFocus", () => {
  it("highlights the +N of a block moved by the pointer without moving the focus", () => {
    document.body.innerHTML = '<button data-program-hidden="a b1">+1</button>'
    const onHidden = vi.fn()
    const { result } = renderHook(() => useMovedBlockFocus(loaded, onHidden))
    act(() => result.current(block, false))
    expect(onHidden).toHaveBeenCalledExactlyOnceWith(block.id)
    expect(document.body).toHaveFocus()
  })

  it("leaves the highlight alone when a pointer-moved block has a tile of its own", () => {
    document.body.innerHTML = '<button data-program-move="b1">Move</button>'
    const onHidden = vi.fn()
    const { result } = renderHook(() => useMovedBlockFocus(loaded, onHidden))
    act(() => result.current(block, false))
    expect(onHidden).not.toHaveBeenCalled()
  })

  it("focuses the +N and highlights it after a keyboard move", () => {
    document.body.innerHTML = '<button data-program-hidden="b1">+1</button>'
    const onHidden = vi.fn()
    const { result } = renderHook(() => useMovedBlockFocus(loaded, onHidden))
    act(() => result.current(block))
    expect(onHidden).toHaveBeenCalledOnce()
    expect(document.querySelector("button")).toHaveFocus()
  })

  it("still highlights the +N after a keyboard move when the user focused something else meanwhile", () => {
    document.body.innerHTML =
      '<button data-program-hidden="b1">+1</button><button id="other">Add block</button>'
    const other = document.querySelector<HTMLButtonElement>("#other")!
    other.focus()
    const onHidden = vi.fn()
    const { result } = renderHook(() => useMovedBlockFocus(loaded, onHidden))
    act(() => result.current(block))
    expect(onHidden).toHaveBeenCalledExactlyOnceWith(block.id)
    expect(other).toHaveFocus()
  })

  // The reload right after the move fails, so the block still shows in its old column.
  function moveBeforeReload() {
    document.body.innerHTML =
      '<button data-program-move="b1">Move</button><button id="other">Add block</button>'
    const onHidden = vi.fn()
    const { result, rerender } = renderHook(
      (terms: TermProgram[]) => useMovedBlockFocus(terms, onHidden),
      { initialProps: stale },
    )
    act(() => result.current(block))
    expect(document.querySelector("[data-program-move]")).toHaveFocus()
    expect(onHidden).not.toHaveBeenCalled()
    // A later load hides the block behind a "+N".
    const loadLater = () => {
      const hidden = document.createElement("button")
      hidden.dataset.programHidden = "b1"
      document.querySelector("[data-program-move]")!.replaceWith(hidden)
      rerender(loaded)
      return hidden
    }
    return { onHidden, loadLater, rerender }
  }

  it("focuses and highlights the +N once a later load shows the moved block there", () => {
    const { onHidden, loadLater, rerender } = moveBeforeReload()
    const hidden = loadLater()
    expect(hidden).toHaveFocus()
    expect(onHidden).toHaveBeenCalledExactlyOnceWith(block.id)
    // Done: a further load leaves the focus and the highlight alone.
    hidden.blur()
    rerender(programWith(block.date))
    expect(document.body).toHaveFocus()
    expect(onHidden).toHaveBeenCalledOnce()
  })

  it.each([
    ["focused something else", (other: HTMLElement) => other.focus()],
    ["clicked elsewhere", (other: HTMLElement) => fireEvent.pointerDown(other)],
  ])("does not take the focus on a later load after the user %s", (_, takeOver) => {
    const { onHidden, loadLater } = moveBeforeReload()
    const other = document.querySelector<HTMLElement>("#other")!
    takeOver(other)
    ;(document.activeElement as HTMLElement).blur()
    loadLater()
    expect(document.body).toHaveFocus()
    expect(onHidden).toHaveBeenCalledOnce()
  })
})
