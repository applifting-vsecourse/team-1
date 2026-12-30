import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vitest"

import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"

import { RoomDistributionCard } from "./RoomDistributionCard"

afterEach(() => vi.unstubAllGlobals())

it("follows the container layout in tab order and keeps focus when the layout changes", async () => {
  const user = userEvent.setup()
  let resize: () => void = vi.fn()
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback
      }

      observe = vi.fn()
      disconnect = vi.fn()
    },
  )
  render(
    <RoomDistributionCard
      actions={
        <>
          <Button>Propose distribution</Button>
          <Button>Unfulfilled wishes</Button>
        </>
      }
      publication={<Switch aria-label="Publish the room assignment" />}
      notices={null}
    />,
  )
  const publication = screen.getByRole("switch")
  const proposal = screen.getByRole("button", { name: "Propose distribution" })
  const wishes = screen.getByRole("button", { name: "Unfulfilled wishes" })
  const row = publication.parentElement!
  const changeLayout = (direction: "row" | "column") =>
    act(() => {
      row.style.flexDirection = direction
      resize()
    })

  await user.tab()
  expect(publication).toHaveFocus()
  changeLayout("row")
  expect(screen.getAllByRole("switch")).toEqual([publication])
  expect(publication).toHaveFocus()
  await user.tab({ shift: true })
  expect(wishes).toHaveFocus()
  await user.tab({ shift: true })
  expect(proposal).toHaveFocus()

  changeLayout("column")
  expect(proposal).toHaveFocus()
  await user.tab({ shift: true })
  expect(publication).toHaveFocus()
})
