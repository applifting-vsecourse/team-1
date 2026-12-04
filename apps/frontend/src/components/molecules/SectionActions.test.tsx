import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"

// F6 Panel sekce akce: secondary first, the primary last; below lg the primary fills the row and the
// secondary is in a „⋯“ menu at its end.
describe("SectionActions", () => {
  it("ends the row with the primary on desktop; below lg the primary grows and „⋯“ ends the row", async () => {
    const copy = vi.fn()
    render(
      <SectionActions
        secondary={<button type="button">Copy program</button>}
        menu={
          <DropdownMenuItem
            className={sectionMenuItemClassName}
            onSelect={copy}
          >
            Copy program
          </DropdownMenuItem>
        }
        primary={<button type="button">Add block</button>}
      />,
    )

    const primaryCell = screen.getByRole("button", { name: "Add block" }).parentElement!
    expect(primaryCell).toHaveClass("max-lg:flex-1", "max-lg:*:w-full")
    const row = primaryCell.parentElement!
    expect(row).toHaveClass("w-full", "lg:w-auto", "lg:justify-end", "lg:ml-auto", "print:hidden")
    const secondaryCell = screen.getByRole("button", { name: "Copy program" }).parentElement!
    expect(secondaryCell).toHaveClass("max-lg:hidden")
    expect(secondaryCell.nextElementSibling).toBe(primaryCell)
    const more = screen.getByRole("button", { name: "More actions" })
    // eslint-disable-next-line no-restricted-syntax -- size-11 is the icon-lg size of the button in components/ui
    expect(more).toHaveClass("lg:hidden", "size-11", "shrink-0")
    expect(row.lastElementChild).toBe(more)

    await userEvent.click(more)
    const item = within(await screen.findByRole("menu")).getByRole("menuitem", {
      name: "Copy program",
    })
    expect(item).toHaveClass("min-h-control")
    await userEvent.click(item)
    expect(copy).toHaveBeenCalledOnce()
  })

  it("keeps the secondary in sight and has no menu when the section has no primary", () => {
    render(
      <SectionActions
        secondary={<button type="button">Print overview</button>}
        menu={<DropdownMenuItem>Print overview</DropdownMenuItem>}
      />,
    )

    const secondaryCell = screen.getByRole("button", { name: "Print overview" }).parentElement!
    expect(secondaryCell).not.toHaveClass("max-lg:hidden")
    // Without a primary the secondary actions share the row below lg.
    expect(secondaryCell).toHaveClass("max-lg:flex-1", "max-lg:*:flex-1")
    expect(screen.queryByRole("button", { name: "More actions" })).not.toBeInTheDocument()
  })
})
