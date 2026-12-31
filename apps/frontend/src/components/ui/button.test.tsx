import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Ellipsis } from "lucide-react"
import { expect, it, vi } from "vitest"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

it("reveals the action label on hover and on keyboard focus", async () => {
  const user = userEvent.setup()
  render(
    <Button
      size="icon"
      aria-label="More actions"
    >
      <Ellipsis aria-hidden />
    </Button>,
  )

  const button = screen.getByRole("button", { name: "More actions" })
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()

  await user.hover(button)
  expect(await screen.findByRole("tooltip")).toHaveTextContent("More actions")
  await user.unhover(button)
  await user.keyboard("{Escape}")
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()

  await user.tab()
  expect(button).toHaveFocus()
  expect(await screen.findByRole("tooltip")).toHaveTextContent("More actions")
  expect(button).toHaveAccessibleDescription("More actions")
})

it("shows a disabled action on hover while keeping it disabled and out of the tab order", async () => {
  const user = userEvent.setup()
  const onClick = vi.fn()
  render(
    <>
      <Button
        size="icon"
        aria-label="More actions"
        disabled
        onClick={onClick}
      >
        <Ellipsis aria-hidden />
      </Button>
      <Button>Back</Button>
    </>,
  )

  const disabled = screen.getByRole("button", { name: "More actions" })
  expect(disabled).toBeDisabled()
  await user.hover(disabled)
  expect(await screen.findByRole("tooltip")).toHaveTextContent("More actions")
  await user.click(disabled)
  expect(onClick).not.toHaveBeenCalled()

  await user.tab()
  expect(screen.getByRole("button", { name: "Back" })).toHaveFocus()
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
})

it("preserves keyboard activation and state of menu triggers", async () => {
  const user = userEvent.setup()
  render(
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          aria-label="More actions"
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>Edit</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>,
  )

  const button = screen.getByRole("button", { name: "More actions" })
  await user.tab()
  expect(await screen.findByRole("tooltip")).toBeInTheDocument()
  expect(button).toHaveAttribute("data-state", "closed")

  await user.keyboard("{Enter}")
  expect(button).toHaveAttribute("data-state", "open")
  expect(
    within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Edit" }),
  ).toHaveFocus()
})

it("leaves visibly labelled controls without a tooltip", async () => {
  const user = userEvent.setup()
  render(<Button aria-label="Go back to the event">Back</Button>)
  await user.tab()
  expect(screen.getByRole("button", { name: "Go back to the event" })).toHaveFocus()
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
})

it("keeps an existing tooltip with additional help", async () => {
  const user = userEvent.setup()
  render(
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size="icon"
            aria-label="More actions"
          >
            <Ellipsis aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Actions for this row</TooltipContent>
      </Tooltip>
    </TooltipProvider>,
  )

  await user.tab()
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Actions for this row")
})

it("gives a row icon button a 44 px target on a phone", () => {
  render(
    <Button
      size="icon-sm"
      aria-label="Edit"
    />,
  )

  expect(screen.getByRole("button", { name: "Edit" })).toHaveClass("size-8", "max-md:size-control")
})
