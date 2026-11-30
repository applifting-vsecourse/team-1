import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"

// F6 Panel sekce akce: secondary first, the primary last; below lg the secondary is in a „⋯“ menu.
describe("SectionActions", () => {
  it("ends the toolbar row with the primary and hides the secondary behind „⋯“ below lg", async () => {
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

    const primary = screen.getByRole("button", { name: "Add block" })
    const row = primary.parentElement!
    expect(row).toHaveClass("justify-end", "lg:ml-auto", "print:hidden")
    expect(row.lastElementChild).toBe(primary)
    expect(screen.getByRole("button", { name: "Copy program" }).parentElement).toHaveClass(
      "max-lg:hidden",
    )
    const more = screen.getByRole("button", { name: "More actions" })
    expect(more).toHaveClass("lg:hidden", "size-11")

    await userEvent.click(more)
    const item = within(await screen.findByRole("menu")).getByRole("menuitem", {
      name: "Copy program",
    })
    expect(item).toHaveClass("min-h-11")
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

    expect(screen.getByRole("button", { name: "Print overview" }).parentElement).not.toHaveClass(
      "max-lg:hidden",
    )
    expect(screen.queryByRole("button", { name: "More actions" })).not.toBeInTheDocument()
  })
})
