import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderTestRoute } from "@/test/render-test-route"

import { OrganizerMealRoster } from "@/features/meals/components/OrganizerMealRoster"

import { OrganizerMealEditor } from "./OrganizerMealEditor"

const person = {
  applicationId: "a",
  eventName: "Camp",
  firstName: "Adam",
  lastName: "Dvořák",
  options: [{ id: "veg", name: "Vegetarian" }],
  selectedOptionIds: [],
  allergies: null,
  specialRequest: null,
  noRestrictions: false,
  editable: true,
}

function renderEditor(isEditable = true) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <OrganizerMealEditor
        eventId="camp"
        meals={{ ...person, state: "missing", editable: isEditable }}
      />
    </QueryClientProvider>,
  )
}
afterEach(() => vi.restoreAllMocks())

describe("organizer meal editor", () => {
  it("reads the restrictions again, and so logs them again, each time it is opened from the state", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() => Promise.resolve(Response.json(person)))
    const user = userEvent.setup()
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <OrganizerMealEditor
          eventId="camp"
          meals={{
            applicationId: "a",
            firstName: "Adam",
            lastName: "Dvořák",
            state: "restricted",
            editable: true,
          }}
        />
      </QueryClientProvider>,
    )
    const edit = screen.getByRole("button", { name: /Edit meals for Adam/ })
    expect(edit).toHaveAttribute("data-size", "icon-sm")

    await user.click(edit)
    await screen.findByRole("checkbox", { name: "Vegetarian" })
    await user.click(screen.getByRole("button", { name: "Cancel" }))
    await user.click(edit)
    await screen.findByRole("checkbox", { name: "Vegetarian" })

    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
  })

  it("discards the draft on cancel and saves only on explicit submit", async () => {
    const writes: Request[] = []
    vi.spyOn(globalThis, "fetch").mockImplementation((request) => {
      const input = request as Request
      if (input.method === "GET") return Promise.resolve(Response.json(person))
      writes.push(input.clone())
      return Promise.resolve(Response.json({ ...person, noRestrictions: true }))
    })
    const user = userEvent.setup()
    renderEditor()
    const edit = screen.getByRole("button", { name: /Edit meals for Adam/ })
    await user.click(edit)
    await user.click(await screen.findByRole("checkbox", { name: "Vegetarian" }))
    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(writes).toHaveLength(0)
    await user.click(edit)
    const dialog = within(screen.getByRole("dialog"))
    expect(await dialog.findByRole("checkbox", { name: "Vegetarian" })).not.toBeChecked()
    await user.click(dialog.getByRole("checkbox", { name: "No restrictions" }))
    await user.click(dialog.getByRole("button", { name: /save/i }))
    expect(writes).toHaveLength(1)
    const req = writes[0]!
    expect(req.method).toBe("PUT")
    expect(req.url).toContain("/organizer/events/camp/meals/applications/a")
    expect(await req.json()).toEqual({
      optionIds: [],
      allergies: "",
      specialRequest: "",
      noRestrictions: true,
    })
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
  it("unticks the chosen options once „no restrictions“ is chosen and saves none", async () => {
    const writes: Request[] = []
    vi.spyOn(globalThis, "fetch").mockImplementation((request) => {
      const input = request as Request
      if (input.method === "GET") return Promise.resolve(Response.json(person))
      writes.push(input.clone())
      return Promise.resolve(Response.json({ ...person, noRestrictions: true }))
    })
    const user = userEvent.setup()
    renderEditor()
    await user.click(screen.getByRole("button", { name: /Edit meals for Adam/ }))
    const dialog = within(screen.getByRole("dialog"))
    await user.click(await dialog.findByRole("checkbox", { name: "Vegetarian" }))
    await user.click(dialog.getByRole("checkbox", { name: "No restrictions" }))
    expect(dialog.getByRole("checkbox", { name: "Vegetarian" })).not.toBeChecked()
    await user.click(dialog.getByRole("button", { name: /save/i }))
    expect(await writes[0]!.json()).toEqual({
      optionIds: [],
      allergies: "",
      specialRequest: "",
      noRestrictions: true,
    })
  })
  it("keeps the dialog open and shows the error when saving fails", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((request) =>
      Promise.resolve(
        (request as Request).method === "GET"
          ? Response.json(person)
          : Response.json(
              { statusCode: 500, code: "INTERNAL_ERROR", message: "Save failed" },
              { status: 500 },
            ),
      ),
    )
    const user = userEvent.setup()
    renderEditor()
    await user.click(screen.getByRole("button", { name: /Edit meals for Adam/ }))
    await user.click(await screen.findByRole("checkbox", { name: "No restrictions" }))
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: /save/i }))
    expect(await screen.findByRole("alert")).toBeInTheDocument()
    expect(screen.getByRole("dialog")).toBeInTheDocument()
  })
  it("hides the action when the application is read-only", () => {
    renderEditor(false)
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})

describe("organizer meal roster", () => {
  it("filters the participant rows and links to their meal details", async () => {
    const rows = [
      {
        applicationId: "a",
        firstName: "Adam",
        lastName: "Dvořák",
        state: "missing",
        restrictions: [],
      },
      {
        applicationId: "b",
        firstName: "Eva",
        lastName: "Malá",
        state: "restricted",
        restrictions: ["Vegetarian"],
      },
    ]
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const search = new URL((input as Request).url).searchParams
      const diet = search.get("diet")
      const q = search.get("q")?.toLowerCase() ?? ""
      return Promise.resolve(
        Response.json({
          counts: { all: 2, missing: 1, none: 0, restricted: 1 },
          rows: rows.filter(
            (person) =>
              (diet === "all" || person.state === diet) &&
              `${person.firstName} ${person.lastName}`.toLowerCase().includes(q),
          ),
        }),
      )
    })
    const user = userEvent.setup()
    renderTestRoute(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <OrganizerMealRoster
          eventId="camp"
          termId="week-one"
        />
      </QueryClientProvider>,
    )
    const filters = await screen.findByRole("radiogroup", { name: "Meal preferences status" })
    expect(await within(filters).findByRole("radio", { name: "All · 2" })).toBeChecked()
    // On a phone the four filters wrap into a grid, none is cut off at the edge (jsdom has no layout).
    expect(filters).toHaveClass("max-lg:grid", "max-lg:grid-cols-2", "max-lg:*:whitespace-normal")
    const restricted = within(filters).getByRole("radio", { name: "With restrictions · 1" })
    await user.click(restricted)
    expect(restricted).toBeChecked()
    expect(await screen.findByText("Vegetarian")).toBeVisible()
    expect(screen.queryByText("Adam Dvořák")).not.toBeInTheDocument()
    expect(new URL((fetch.mock.calls.at(-1)?.[0] as Request).url).searchParams.get("diet")).toBe(
      "restricted",
    )
    await user.click(restricted)
    expect(restricted).toBeChecked()
    const detail = screen.getByRole("link", { name: /Eva Malá/ })
    expect(detail).toHaveAttribute(
      "href",
      expect.stringContaining("/organizer/events/camp/applications/b?from=meals"),
    )
    expect(detail).toHaveAttribute("href", expect.stringContaining("diet%3Drestricted"))
    expect(detail).toHaveAttribute("href", expect.stringContaining("#meals"))
    expect(screen.queryByRole("button", { name: /Edit meals for/ })).not.toBeInTheDocument()

    const search = screen.getByRole("searchbox", { name: "Search participants" })
    await user.type(search, "zzz")
    await screen.findByText("No participants match your selection.")
    expect(search).toHaveValue("zzz")
    expect(new URL((fetch.mock.calls.at(-1)?.[0] as Request).url).searchParams.get("q")).toBe("zzz")
  })
})
