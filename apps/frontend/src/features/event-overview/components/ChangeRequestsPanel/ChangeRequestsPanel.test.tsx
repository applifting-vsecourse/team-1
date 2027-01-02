import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest"

import { applicationKeys } from "@/lib/queryKeys"
import { apiError } from "@/test/api-error"
import { renderTestRoute } from "@/test/render-test-route"

import { ChangeRequestsPanel } from "@/features/event-overview/components/ChangeRequestsPanel/ChangeRequestsPanel"

const { get, patch } = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get, patch },
}))

const request = {
  id: "r1",
  applicationId: "a1",
  eventId: "e1",
  participantName: "Adam Test",
  participantGender: "MALE",
  currentTermIds: ["t1"],
  requestedTermIds: ["t2"],
  kind: "TERMS",
  currentHealthNote: null,
  requestedHealthNote: null,
  currentPriceCzk: 4900,
  requestedPriceCzk: 5600,
  status: "PENDING",
  rejectionReason: null,
  createdAt: "2027-07-03T12:00:00Z",
  reviewedAt: null,
  terms: [
    { id: "t1", name: "First", startsOn: "2027-07-12", endsOn: "2027-07-18", priceCzk: 4900 },
    { id: "t2", name: "Second", startsOn: "2027-07-19", endsOn: "2027-07-25", priceCzk: 5600 },
  ],
}

const healthRequest = {
  ...request,
  id: "r2",
  currentTermIds: [],
  requestedTermIds: [],
  kind: "HEALTH",
  currentHealthNote: "Astma",
  requestedHealthNote: "Astma, alergie",
}

const occupancy = (free: number) => ({
  eventId: "e1",
  terms: [
    {
      ...request.terms[1],
      roomMode: "GENDERED",
      roomCount: 1,
      capacity: 2,
      confirmed: 2 - free,
      free,
      waitlisted: 0,
      byGender: {
        FEMALE: { capacity: 0, confirmed: 0, free: 0, waitlisted: 0 },
        MALE: { capacity: 2, confirmed: 2 - free, free, waitlisted: 0 },
      },
    },
  ],
})
const readOccupancy = vi.fn<() => Promise<unknown>>()

beforeEach(() => {
  get.mockReset()
  patch.mockReset()
  readOccupancy.mockReset().mockResolvedValue(occupancy(1))
  get.mockImplementation((path: string) => ({
    json: () => (path.endsWith("occupancy") ? readOccupancy() : Promise.resolve([request])),
  }))
})

const fullMessage =
  "This term is full, so you can’t approve the request right now. The original participation remains valid for now."

describe("ChangeRequestsPanel", () => {
  it.each([
    [-5, "Over capacity: 5"],
    [0, null],
  ])("offers no free bed, not a negative count, for %i free", async (free, warning) => {
    readOccupancy.mockResolvedValue(occupancy(free))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderTestRoute(
      <QueryClientProvider client={client}>
        <ChangeRequestsPanel eventId="e1" />
      </QueryClientProvider>,
    )
    const row = await screen.findByRole("heading", { name: "Adam Test" })
    await userEvent.setup().click(row)
    expect(await screen.findByText(/0 free beds/)).toBeInTheDocument()
    expect(screen.queryByText(/-5/)).not.toBeInTheDocument()
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByText(/Free beds for men in/)).toBeInTheDocument()
    expect(within(dialog).getByText(fullMessage)).toBeInTheDocument()
    expect(within(dialog).queryByText(/The original term is released/)).toBeNull()
    expect(within(dialog).getByRole("button", { name: "Approve request" })).toBeDisabled()
    expect(within(dialog).getByRole("button", { name: "Decline request" })).toBeEnabled()
    // The start of the request, which is in sight also when the dialog scrolls.
    expect(within(dialog).getByRole("heading", { name: /Adam Test/ })).toHaveFocus()
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
    if (warning) {
      expect(within(dialog).getByRole("button", { name: warning })).toBeInTheDocument()
    } else {
      expect(
        within(dialog).queryByRole("button", { name: /Over capacity/ }),
      ).not.toBeInTheDocument()
    }
  })

  it.each([
    ["a cached full term", occupancy(0)],
    ["a cached free bed", occupancy(1)],
    ["no cached occupancy", undefined],
  ] as const)("requires a successful retry after a failed refresh with %s", async (_, cached) => {
    const refresh = Promise.withResolvers<unknown>()
    if (cached) readOccupancy.mockResolvedValueOnce(cached)
    else readOccupancy.mockRejectedValueOnce(new Error("offline"))
    readOccupancy.mockReturnValueOnce(refresh.promise)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderTestRoute(
      <QueryClientProvider client={client}>
        <ChangeRequestsPanel eventId="e1" />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Review request" }))
    const dialog = within(screen.getByRole("dialog"))
    const approve = dialog.getByRole("button", { name: "Approve request" })
    const decline = dialog.getByRole("button", { name: "Decline request" })
    expect(approve).toBeDisabled()
    expect(decline).toBeDisabled()
    expect(dialog.getByRole("status")).toBeVisible()
    expect(dialog.queryByText(fullMessage)).not.toBeInTheDocument()

    refresh.reject(new Error("offline"))
    expect(await dialog.findByText("Capacity could not be loaded")).toBeVisible()
    expect(dialog.queryByText(fullMessage)).not.toBeInTheDocument()
    expect(dialog.queryByText(/free beds/i)).not.toBeInTheDocument()
    expect(dialog.queryByText(/The original term is released/)).not.toBeInTheDocument()
    expect(approve).toBeDisabled()
    expect(decline).toBeDisabled()

    await user.click(dialog.getByRole("button", { name: "Refresh request" }))
    expect(await dialog.findByText(/1 free bed/)).toBeVisible()
    expect(dialog.queryByText("Capacity could not be loaded")).not.toBeInTheDocument()
    expect(approve).toBeEnabled()
    expect(decline).toBeEnabled()
    expect(patch).not.toHaveBeenCalled()
  })

  it("keeps a raced request open until a refresh finds a free bed", async () => {
    patch.mockRejectedValueOnce(apiError("CAPACITY_EXCEEDED"))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderTestRoute(
      <QueryClientProvider client={client}>
        <ChangeRequestsPanel eventId="e1" />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    await user.click(await screen.findByRole("heading", { name: "Adam Test" }))
    const approve = screen.getByRole("button", { name: "Approve request" })
    await waitFor(() => expect(approve).toBeEnabled())
    await user.click(approve)
    expect(await screen.findByText(fullMessage)).toBeInTheDocument()
    expect(screen.queryByText(/1 free bed/)).not.toBeInTheDocument()
    expect(approve).toBeDisabled()
    readOccupancy.mockRejectedValueOnce(new Error("offline"))
    await user.click(screen.getByRole("button", { name: "Refresh request" }))
    expect(await screen.findByText("Capacity could not be loaded")).toBeVisible()
    expect(screen.queryByText(fullMessage)).not.toBeInTheDocument()
    expect(approve).toBeDisabled()
    await user.click(screen.getByRole("button", { name: "Refresh request" }))
    await waitFor(() => expect(approve).toBeEnabled())
    expect(screen.queryByText(fullMessage)).not.toBeInTheDocument()
    await user.click(approve)
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(2))
  })

  it("opens the review dialog and approves the request", async () => {
    patch.mockResolvedValue(undefined)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const transportKey = applicationKeys.transport(request.applicationId, "organizer")
    client.setQueryData(transportKey, [])
    renderTestRoute(
      <QueryClientProvider client={client}>
        <ChangeRequestsPanel eventId="e1" />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    expect(screen.queryByRole("button", { name: "Approve request" })).not.toBeInTheDocument()
    await user.click(await screen.findByRole("heading", { name: "Adam Test" }))
    const dialog = screen.getByRole("dialog", { name: "Review request: Adam Test" })
    expect(within(dialog).getByRole("link", { name: "Application detail" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/applications/a1?from=requests",
    )
    expect(within(dialog).getByText(/CZK\s*4,900/)).toBeInTheDocument()
    expect(await within(dialog).findByText(/1 free bed/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Approve request" }))
    await waitFor(() => expect(client.getQueryState(transportKey)?.isInvalidated).toBe(true))
    expect(patch).toHaveBeenCalledWith("organizer/events/e1/change-requests/r1/approve", {
      json: {},
    })
  })

  it("explains how to retry a failed capacity refresh in the open decline confirmation", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderTestRoute(
      <QueryClientProvider client={client}>
        <ChangeRequestsPanel eventId="e1" />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Review request" }))
    await screen.findByText(/1 free bed/)
    await user.click(screen.getByRole("button", { name: "Decline request" }))
    const confirmation = within(screen.getByRole("dialog", { name: "Decline request" }))
    const submit = confirmation.getByRole("button", { name: "Decline request" })
    await user.type(confirmation.getByRole("textbox"), "Please contact us")
    expect(submit).toBeEnabled()

    const refresh = Promise.withResolvers<unknown>()
    readOccupancy.mockReturnValueOnce(refresh.promise)
    onTestFinished(() => focusManager.setFocused(undefined))
    focusManager.setFocused(false)
    focusManager.setFocused(true)
    await waitFor(() => expect(submit).toBeDisabled())
    expect(confirmation.queryByRole("alert")).not.toBeInTheDocument()
    refresh.reject(new Error("offline"))
    const alert = await confirmation.findByRole("alert")
    expect(alert).toBeVisible()
    expect(alert).toHaveTextContent("Capacity could not be loaded")
    expect(alert).toHaveTextContent("Select “Back to request”, then “Refresh request”.")
    expect(submit).toBeDisabled()
    await user.click(submit)
    expect(patch).not.toHaveBeenCalled()

    await user.click(confirmation.getByRole("button", { name: "Back to request" }))
    await user.click(screen.getByRole("button", { name: "Refresh request" }))
    await screen.findByText(/1 free bed/)
    await user.click(screen.getByRole("button", { name: "Decline request" }))
    const reopened = within(screen.getByRole("dialog", { name: "Decline request" }))
    expect(reopened.queryByRole("alert")).not.toBeInTheDocument()
    expect(reopened.getByRole("textbox")).toHaveValue("Please contact us")
    expect(reopened.getByRole("button", { name: "Decline request" })).toBeEnabled()
  })

  it("sends the entered rejection reason", async () => {
    let isRejected = false
    patch.mockImplementation(() => {
      isRejected = true
      return Promise.resolve()
    })
    get.mockImplementation((path: string) => ({
      json: () =>
        Promise.resolve(
          path.endsWith("/change-requests/r1")
            ? {
                ...request,
                status: "REJECTED",
                rejectionReason: "Please contact us",
                reviewedAt: "2027-07-03T13:00:00Z",
              }
            : path.endsWith("occupancy")
              ? occupancy(0)
              : !isRejected
                ? [request]
                : [],
        ),
    }))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderTestRoute(
      <QueryClientProvider client={client}>
        <ChangeRequestsPanel eventId="e1" />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Review request" }))
    const dialog = screen.getByRole("dialog", { name: "Review request: Adam Test" })
    await user.click(within(dialog).getByRole("button", { name: "Decline request" }))
    const confirmation = screen.getByRole("dialog", { name: "Decline request" })
    expect(patch).not.toHaveBeenCalled()
    await user.type(
      within(confirmation).getByRole("textbox", { name: "Reason for declining" }),
      "Please contact us",
    )
    await user.click(within(confirmation).getByRole("button", { name: "Decline request" }))
    expect(patch).toHaveBeenCalledWith("organizer/events/e1/change-requests/r1/reject", {
      json: { reason: "Please contact us" },
    })
    expect(await screen.findByText("Please contact us")).toBeVisible()
    expect(screen.getByText("Declined")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Back to requests" }))
    expect(await screen.findByText("There are no requests awaiting approval.")).toBeVisible()
    expect(patch).toHaveBeenCalledTimes(1)
  })

  it("shows a health request with the current and the requested note and approves it", async () => {
    patch.mockResolvedValue(undefined)
    // The list carries no notes; the detail does.
    get.mockImplementation((path: string) => ({
      json: () =>
        Promise.resolve(
          path.endsWith("/r2")
            ? healthRequest
            : [{ ...healthRequest, currentHealthNote: null, requestedHealthNote: null }],
        ),
    }))
    renderTestRoute(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ChangeRequestsPanel eventId="e1" />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    expect(await screen.findByText(/^Health restriction change/)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Review request" }))
    const dialog = screen.getByRole("dialog", { name: "Review request: Adam Test" })
    expect(await within(dialog).findByText("Astma")).toBeInTheDocument()
    expect(within(dialog).getByText("Astma, alergie")).toBeInTheDocument()
    expect(dialog).toHaveClass("print:hidden")
    await user.click(within(dialog).getByRole("button", { name: "Approve request" }))
    expect(patch).toHaveBeenCalledWith("organizer/events/e1/change-requests/r2/approve", {
      json: {},
    })
  })
  it("requires a fresh read of a health request when it is reopened", async () => {
    const detail = Promise.withResolvers<unknown>()
    const readDetail = vi
      .fn<() => Promise<unknown>>()
      .mockResolvedValueOnce(healthRequest)
      .mockImplementation(() => detail.promise)
    get.mockImplementation((path: string) => ({
      json: () =>
        path.endsWith("/r2")
          ? readDetail()
          : Promise.resolve([
              { ...healthRequest, currentHealthNote: null, requestedHealthNote: null },
            ]),
    }))
    renderTestRoute(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ChangeRequestsPanel eventId="e1" />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    const review = await screen.findByRole("button", { name: "Review request" })
    await user.click(review)
    expect(await screen.findByText("Astma")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Back to requests" }))

    await user.click(review)
    const dialog = screen.getByRole("dialog", { name: "Review request: Adam Test" })
    expect(within(dialog).queryByText("Astma")).not.toBeInTheDocument()
    expect(readDetail).toHaveBeenCalledTimes(2)
    expect(within(dialog).getByRole("button", { name: "Approve request" })).toBeDisabled()
    expect(within(dialog).getByRole("button", { name: "Decline request" })).toBeDisabled()

    detail.reject(new Error("down"))
    expect(await within(dialog).findByText("Could not load the request details")).toBeVisible()
    expect(within(dialog).getByRole("button", { name: "Approve request" })).toBeDisabled()
  })

  describe.each([
    ["TERMS", request],
    ["HEALTH", healthRequest],
  ])("%s request form", (_kind, item) => {
    const renderPanel = () => {
      get.mockImplementation((path: string) => ({
        json: () =>
          Promise.resolve(
            path.endsWith("occupancy")
              ? { eventId: "e1", terms: [] }
              : path.endsWith(`/${item.id}`)
                ? item
                : [item],
          ),
      }))
      renderTestRoute(
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <ChangeRequestsPanel eventId="e1" />
        </QueryClientProvider>,
      )
    }

    it("is closed until a request is selected", async () => {
      renderPanel()
      expect(await screen.findByRole("button", { name: "Review request" })).toBeInTheDocument()
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
      expect(
        screen.queryByRole("textbox", { name: "Reason for declining" }),
      ).not.toBeInTheDocument()
      await userEvent.setup().click(screen.getByRole("button", { name: "Review request" }))
      expect(screen.getByRole("dialog", { name: "Review request: Adam Test" })).toBeInTheDocument()
    })

    it("closes on Back to requests without any API call or reason kept", async () => {
      renderPanel()
      const user = userEvent.setup()
      await user.click(await screen.findByRole("button", { name: "Review request" }))
      if (_kind === "TERMS") {
        await user.click(screen.getByRole("button", { name: "Decline request" }))
      }
      await user.type(screen.getByRole("textbox", { name: "Reason for declining" }), "draft")
      if (_kind === "TERMS") {
        await user.click(screen.getByRole("button", { name: /^Back to request$/ }))
      }
      await user.click(screen.getByRole("button", { name: "Back to requests" }))
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
      expect(patch).not.toHaveBeenCalled()
      await user.click(screen.getByRole("button", { name: "Review request" }))
      if (_kind === "TERMS") {
        await user.click(screen.getByRole("button", { name: "Decline request" }))
      }
      expect(screen.getByRole("textbox", { name: "Reason for declining" })).toHaveValue("")
    })

    it("closes with the close icon and Escape without any API call", async () => {
      renderPanel()
      const user = userEvent.setup()
      await user.click(await screen.findByRole("button", { name: "Review request" }))
      await user.click(screen.getByRole("button", { name: "Close" }))
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: "Review request" }))
      await user.keyboard("{Escape}")
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
      expect(patch).not.toHaveBeenCalled()
    })
  })
})
