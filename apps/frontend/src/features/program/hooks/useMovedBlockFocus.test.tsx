import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { ProgramBlock } from "@/features/program/api/program"
import { useMovedBlockFocus } from "@/features/program/hooks/useMovedBlockFocus"

const block = { id: "b1", date: "2027-07-14" } as ProgramBlock

afterEach(() => {
  document.body.replaceChildren()
})

describe("useMovedBlockFocus", () => {
  it("highlights the +N of a block moved by the pointer without moving the focus", () => {
    document.body.innerHTML = '<button data-program-hidden="a b1">+1</button>'
    const onHidden = vi.fn()
    const { result } = renderHook(() => useMovedBlockFocus(onHidden))
    act(() => result.current(block, false))
    expect(onHidden).toHaveBeenCalledExactlyOnceWith(block.id)
    expect(document.body).toHaveFocus()
  })

  it("leaves the highlight alone when a pointer-moved block has a tile of its own", () => {
    document.body.innerHTML = '<button data-program-move="b1">Move</button>'
    const onHidden = vi.fn()
    const { result } = renderHook(() => useMovedBlockFocus(onHidden))
    act(() => result.current(block, false))
    expect(onHidden).not.toHaveBeenCalled()
  })

  it("focuses the +N and highlights it after a keyboard move", () => {
    document.body.innerHTML = '<button data-program-hidden="b1">+1</button>'
    const onHidden = vi.fn()
    const { result } = renderHook(() => useMovedBlockFocus(onHidden))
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
    const { result } = renderHook(() => useMovedBlockFocus(onHidden))
    act(() => result.current(block))
    expect(onHidden).toHaveBeenCalledExactlyOnceWith(block.id)
    expect(other).toHaveFocus()
  })
})
