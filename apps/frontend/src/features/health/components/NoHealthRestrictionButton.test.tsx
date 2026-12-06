import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { NoHealthRestrictionButton } from "@/features/health/components/NoHealthRestrictionButton"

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
        note: null,
        editable: true,
        noRestriction: true,
        consentAt: null,
        pendingRequest: null,
      }),
  })
})

describe("NoHealthRestrictionButton", () => {
  it("saves „no restriction“ without a note or consent and without opening the form", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoHealthRestrictionButton applicationId="a1" />
      </QueryClientProvider>,
    )

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "I have no health restriction" }))

    await waitFor(() => expect(put).toHaveBeenCalledTimes(1))
    expect(put.mock.calls[0]?.[1]).toEqual({
      json: { note: "", consent: false, noRestriction: true },
    })
  })
})
