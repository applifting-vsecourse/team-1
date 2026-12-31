import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { MealOptionsEditor } from "@/features/meals/components/MealOptionsEditor/MealOptionsEditor"

const { success } = vi.hoisted(() => ({ success: vi.fn() }))
vi.mock("@/lib/notify", () => ({ notify: { success } }))

const { getOptions, saveMealOptions } = vi.hoisted(() => ({
  getOptions: vi.fn(),
  saveMealOptions: vi.fn(),
}))
vi.mock("@/features/meals/api/meals", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/features/meals/api/meals")>()
  return {
    ...original,
    mealOptionsQueryOptions: (id: string) => ({
      queryKey: ["organizer", "events", id, "meals", "options"],
      queryFn: getOptions,
    }),
    saveMealOptions,
  }
})

const options = [
  { id: "veg", name: "Vegetarian" },
  { id: "gf", name: "Gluten-free" },
]

function setup() {
  getOptions.mockResolvedValue(options)
  saveMealOptions.mockResolvedValue(options)
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MealOptionsEditor eventId="e1" />
    </QueryClientProvider>,
  )
}

describe("MealOptionsEditor", () => {
  beforeEach(() => vi.clearAllMocks())

  it("lists the offered restrictions", async () => {
    setup()
    // The page title and „Zpět“ live in the route under the event header; the editor starts with its card.
    expect(await screen.findByRole("heading", { name: "Available options" })).toBeVisible()
    expect(screen.queryByRole("heading", { name: "Meal options" })).toBeNull()
    expect(
      screen
        .getAllByRole("textbox", { name: /^Option \d+$/ })
        .map((i) => (i as HTMLInputElement).value),
    ).toEqual(["Vegetarian", "Gluten-free"])
    // No preview of the choice beside the form.
    expect(screen.queryByRole("checkbox")).toBeNull()
  })

  it("adds, renames and removes restrictions and saves the whole list", async () => {
    const user = userEvent.setup()
    setup()
    const remove = await screen.findByRole("button", { name: "Remove Gluten-free" })
    expect(remove).toHaveAttribute("data-size", "icon-sm")
    await user.hover(remove)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Remove Gluten-free")
    await user.click(remove)
    await user.click(screen.getByRole("button", { name: "Add restriction" }))
    const inputs = screen.getAllByRole("textbox", { name: /^Option \d+$/ })
    await user.type(inputs[1]!, "Vegan")
    await user.click(screen.getByRole("button", { name: "Save options" }))

    await waitFor(() =>
      expect(saveMealOptions).toHaveBeenCalledWith("e1", [
        { id: "veg", name: "Vegetarian" },
        { id: undefined, name: "Vegan" },
      ]),
    )
    await waitFor(() => expect(success).toHaveBeenCalledWith("Meal options saved"))
  })
})
