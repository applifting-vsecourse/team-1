import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vitest"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useRepeatedPressGuard } from "@/hooks/useRepeatedPressGuard"

afterEach(() => vi.restoreAllMocks())

function Harness({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const guard = useRepeatedPressGuard()
  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
    >
      <DialogContent onPointerDownOutside={guard.onPointerDownOutside}>
        <DialogTitle>Delete transport</DialogTitle>
        <DialogDescription>Are you sure?</DialogDescription>
        <Button onClick={guard.remember}>Back</Button>
      </DialogContent>
    </Dialog>
  )
}

const press = (user: ReturnType<typeof userEvent.setup>, target: Element, x: number, y: number) =>
  user.pointer([{ keys: "[MouseLeft]", target, coords: { clientX: x, clientY: y } }])

function setup() {
  const user = userEvent.setup()
  const onOpenChange = vi.fn()
  render(<Harness onOpenChange={onOpenChange} />)
  const overlay = document.querySelector<HTMLElement>("[data-slot=dialog-overlay]")!
  return { user, onOpenChange, overlay }
}

it("ignores a repeated press on the overlay at the spot of the Back press", async () => {
  const { user, onOpenChange, overlay } = setup()
  await press(user, screen.getByRole("button", { name: "Back" }), 100, 100)
  await press(user, overlay, 104, 103)
  expect(onOpenChange).not.toHaveBeenCalled()
})

it("closes on a deliberate overlay click elsewhere right after a press inside", async () => {
  const { user, onOpenChange, overlay } = setup()
  await press(user, screen.getByText("Delete transport"), 100, 100)
  await press(user, overlay, 700, 20)
  expect(onOpenChange).toHaveBeenCalledWith(false)
})

it("closes on a far overlay click right after the Back press", async () => {
  const { user, onOpenChange, overlay } = setup()
  await press(user, screen.getByRole("button", { name: "Back" }), 100, 100)
  await press(user, overlay, 700, 20)
  expect(onOpenChange).toHaveBeenCalledWith(false)
})

it("closes on an overlay click at the same spot once the double click window passed", async () => {
  const { user, onOpenChange, overlay } = setup()
  await press(user, screen.getByRole("button", { name: "Back" }), 100, 100)
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 1000)
  await press(user, overlay, 100, 100)
  expect(onOpenChange).toHaveBeenCalledWith(false)
})
