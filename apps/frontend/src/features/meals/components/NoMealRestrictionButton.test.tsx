import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { NoMealRestrictionButton } from "@/features/meals/components/NoMealRestrictionButton"

const { put } = vi.hoisted(() => ({ put: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { put },
}))

beforeEach(() => {
  vi.clearAllMocks()
  put.mockReturnValue({
    json: () =>
      Promise.resolve({
        applicationId: "a1",
        eventName: "Camp",
        firstName: "Eva",
        lastName: "Malá",
        options: [],
        selectedOptionIds: [],
        allergies: null,
        specialRequest: null,
        noRestrictions: true,
        editable: true,
      }),
  })
})

describe("NoMealRestrictionButton", () => {
  it("saves „no restriction“ without opening the form", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoMealRestrictionButton applicationId="a1" />
      </QueryClientProvider>,
    )

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "I have no dietary restriction" }))

    await waitFor(() => expect(put).toHaveBeenCalledTimes(1))
    expect(put.mock.calls[0]?.[1]).toEqual({
      json: { optionIds: [], allergies: "", specialRequest: "", noRestrictions: true },
    })
  })
})
