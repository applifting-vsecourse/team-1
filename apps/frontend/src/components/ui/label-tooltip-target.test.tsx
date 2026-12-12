import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it } from "vitest"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

it("focuses the first dialog control without opening its tooltip, so Escape closes the dialog", async () => {
  const user = userEvent.setup()
  render(
    <Dialog>
      <DialogTrigger>Open dialog</DialogTrigger>
      <DialogContent>
        <DialogTitle>Tooltip test</DialogTitle>
        <Button
          size="icon"
          aria-label="More actions"
        />
      </DialogContent>
    </Dialog>,
  )

  await user.tab()
  await user.keyboard("{Enter}")
  expect(await screen.findByRole("button", { name: "More actions" })).toHaveFocus()
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
  await user.keyboard("{Escape}")
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  expect(screen.getByRole("button", { name: "Open dialog" })).toHaveFocus()
})
