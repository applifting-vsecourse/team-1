import { QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { NotificationFeed } from "@/components/organisms/NotificationPanel"
import { applicationKeys, participantKeys } from "@/lib/queryKeys"

import type { AppNotification } from "@/features/notifications/api/notifications"
import { NotificationCenter } from "@/features/notifications/components/NotificationCenter"

const { get, post, navigate } = vi.hoisted(() => ({
  get: vi.fn<(path: string, options?: unknown) => { json: () => Promise<unknown> }>(),
  post: vi.fn<(path: string, options?: unknown) => Promise<unknown>>(() => Promise.resolve({})),
  navigate: vi.fn<(options: unknown) => Promise<void>>(() => Promise.resolve()),
}))
vi.mock("@/lib/api-client", () => ({ api: { get, post } }))
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }))

const notification = (id: string, overrides: Partial<AppNotification> = {}): AppNotification => ({
  id,
  type: "STATUS_CHANGED",
  kind: "CONFIRMED",
  applicationId: "app-1",
  params: {
    eventName: "Letní kemp Lipno 2027",
    participantName: "Adam Dvořák",
    termStartsOn: "2027-07-12",
    termEndsOn: "2027-07-18",
  },
  createdAt: "2027-03-11T09:32:00.000Z",
  readAt: null,
  ...overrides,
})

/** Serves what the API would: the list and the count derived from it. */
function serve(list: AppNotification[] | Error) {
  get.mockImplementation((path) => ({
    json: () => {
      if (list instanceof Error) return Promise.reject(list)
      if (path === "notifications/unread-count") {
        return Promise.resolve({ count: list.filter((item) => item.readAt === null).length })
      }
      return Promise.resolve(list)
    },
  }))
}

function renderCenter(additionalFeed?: NotificationFeed, area?: "participant" | "organizer") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <NotificationCenter
        additionalFeed={additionalFeed}
        area={area}
      />
    </QueryClientProvider>,
  )
  return client
}

const open = async () => {
  await userEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
  return screen.findByRole("dialog")
}

describe("NotificationCenter", () => {
  beforeEach(() => {
    get.mockReset()
    post.mockClear()
    navigate.mockClear()
  })

  it("shows the number of unread notifications next to the bell", async () => {
    serve([
      notification("1"),
      notification("2"),
      notification("3", { readAt: "2027-03-12T08:00:00.000Z" }),
    ])
    renderCenter()

    expect(await screen.findByRole("button", { name: "Notifications, 2 unread" })).toBeVisible()
    expect(get).toHaveBeenCalledWith("notifications/unread-count", {
      searchParams: { transportRemoved: true },
    })
  })

  const requestFeed = (): NotificationFeed => ({
    items: [
      {
        id: "n1",
        applicationId: "request-app",
        createdAt: "2027-03-12T09:32:00.000Z",
        isUnread: true,
        title: "Change request approved",
        participant: "Summer camp",
        context: "",
        time: "12. 3. 2027",
      },
    ],
    unreadCount: 1,
    state: "ready",
    onRetry: vi.fn(),
    onMarkRead: vi.fn(),
    onMarkAllRead: vi.fn(),
  })

  it("combines both sources under one bell and opens a change request with a colliding id", async () => {
    serve([notification("n1")])
    const feed = requestFeed()
    renderCenter(feed)
    expect(await screen.findByRole("button", { name: "Notifications, 2 unread" })).toBeVisible()
    expect(screen.getAllByRole("button", { name: /^Notifications/ })).toHaveLength(1)
    const panel = within(await open())
    await panel.findByText("Change request approved")
    const rows = panel.getAllByRole("listitem")
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent("Change request approved")
    await userEvent.click(
      panel.getByRole("button", { name: /Change request approved.*Application detail/ }),
    )
    expect(feed.onMarkRead).toHaveBeenCalledWith("n1")
    expect(post).not.toHaveBeenCalled()
    expect(navigate).toHaveBeenCalledWith({
      to: "/participant/applications/$applicationId",
      params: { applicationId: "request-app" },
    })
  })

  it("opens the post of a board notification", async () => {
    serve([
      notification("n1", {
        type: "BOARD",
        kind: "BOARD_POST_PUBLISHED",
        params: {
          eventName: "Letní kemp Lipno 2027",
          participantName: "Adam Dvořák",
          postId: "post-1",
          postTitle: "Změna programu",
        },
      }),
    ])
    renderCenter()
    const panel = within(await open())

    await userEvent.click(await panel.findByRole("button", { name: /Open post/ }))

    expect(post).toHaveBeenCalledWith("notifications/n1/read")
    expect(navigate).toHaveBeenCalledWith({
      to: "/participant/board/$postId",
      params: { postId: "post-1" },
    })
  })

  it("marks both sources as read", async () => {
    serve([notification("n1")])
    const feed = requestFeed()
    renderCenter(feed)
    const panel = within(await open())
    await userEvent.click(await panel.findByRole("button", { name: "Mark all as read" }))
    expect(post).toHaveBeenCalledWith("notifications/read-all", {
      searchParams: { transportRemoved: true },
    })
    expect(feed.onMarkAllRead).toHaveBeenCalled()
  })

  it("retries both sources when the change request source fails", async () => {
    serve([])
    const feed = { ...requestFeed(), state: "error" as const }
    renderCenter(feed)
    const panel = within(await open())
    await userEvent.click(await panel.findByRole("button", { name: "Try again" }))
    expect(feed.onRetry).toHaveBeenCalled()
    expect(get).toHaveBeenCalledWith("notifications", {
      searchParams: { transportRemoved: true },
    })
  })

  it("hides the number when everything is read", async () => {
    serve([notification("1", { readAt: "2027-03-12T08:00:00.000Z" })])
    renderCenter()

    await waitFor(() => expect(get).toHaveBeenCalled())
    expect(await screen.findByRole("button", { name: "Notifications" })).toBeVisible()
  })

  it("lists the notifications as rows that open, unread ones marked with the dot", async () => {
    serve([notification("1"), notification("2", { readAt: "2027-03-12T08:00:00.000Z" })])
    renderCenter()
    const panel = within(await open())

    expect(await panel.findAllByText("Application confirmed")).toHaveLength(2)
    const [unread, read] = panel.getAllByRole("button", { name: /^Application confirmed/ })
    expect(unread).toHaveAccessibleName(/New, Application detail$/)
    expect(unread).toHaveAttribute("data-unread", "true")
    expect(read).toHaveAccessibleName(/Read, Application detail$/)
    expect(read).toHaveAttribute("data-unread", "false")
    expect(panel.getByRole("button", { name: "Mark all as read" })).toBeVisible()
    // Opening a notification marks it as read; there is no separate action per row (Figma F4).
    expect(panel.queryByRole("button", { name: "Mark as read" })).not.toBeInTheDocument()
  })

  it("shows the loading state while the list is fetched", async () => {
    get.mockImplementation((path) => ({
      json: () =>
        path === "notifications/unread-count"
          ? Promise.resolve({ count: 0 })
          : new Promise<never>(() => undefined),
    }))
    renderCenter()
    const panel = within(await open())

    expect(panel.getByText("Loading notifications…").closest('[role="status"]')).toBeInTheDocument()
    expect(panel.getByText("Loading…").closest('[role="status"]')).toBeInTheDocument()
  })

  it("shows the error state and retries", async () => {
    serve(new Error("boom"))
    renderCenter()
    const panel = within(await open())

    expect(await panel.findByText("The notifications couldn't be loaded.")).toBeVisible()
    serve([])
    await userEvent.click(panel.getByRole("button", { name: "Try again" }))
    expect(await panel.findByText("No notifications yet.")).toBeVisible()
  })

  it("shows the empty state", async () => {
    serve([])
    renderCenter()
    const panel = within(await open())

    expect(await panel.findByText("No notifications yet.")).toBeVisible()
    expect(panel.getByText("Changes to applications and payments will appear here.")).toBeVisible()
    expect(panel.queryByRole("button", { name: "Mark all as read" })).not.toBeInTheDocument()
  })

  it("has no mark-all action when everything is read", async () => {
    serve([notification("1", { readAt: "2027-03-12T08:00:00.000Z" })])
    renderCenter()
    const panel = within(await open())

    expect(await panel.findByRole("button", { name: /Read, Application detail$/ })).toBeVisible()
    expect(panel.queryByRole("button", { name: "Mark all as read" })).not.toBeInTheDocument()
  })

  it("marks all as read", async () => {
    serve([notification("n1"), notification("n2")])
    renderCenter()
    const panel = within(await open())

    await userEvent.click(await panel.findByRole("button", { name: "Mark all as read" }))

    expect(post).toHaveBeenCalledWith("notifications/read-all", {
      searchParams: { transportRemoved: true },
    })
  })

  it("opens the application, marking the notification as read", async () => {
    serve([notification("n1", { applicationId: "app-7" })])
    renderCenter()
    const panel = within(await open())

    await userEvent.click(await panel.findByRole("button", { name: /Application detail/ }))

    expect(post).toHaveBeenCalledWith("notifications/n1/read")
    expect(navigate).toHaveBeenCalledWith({
      to: "/participant/applications/$applicationId",
      params: { applicationId: "app-7" },
    })
  })

  it("opens the right application for namesakes on the same ride", async () => {
    serve(
      ["LKL-0048", "LKL-0049"].map((applicationCode, index) =>
        notification(`notice-${index}`, {
          type: "REQUEST",
          kind: "TRANSPORT_REMOVED",
          applicationId: `app-${index}`,
          params: {
            ...notification("n1").params,
            applicationCode,
            termId: "term-1",
            transportName: "Bus",
            departurePlace: "Praha",
            departureAt: new Date(2027, 6, 12, 8, 30).toISOString(),
          },
        }),
      ),
    )
    renderCenter()
    const panel = within(await open())
    expect(await panel.findAllByText("Departure: Praha · 12 Jul 2027, 08:30")).toHaveLength(2)
    await userEvent.click(panel.getByRole("button", { name: /Adam Dvořák \(LKL-0049\)/ }))
    expect(navigate).toHaveBeenCalledWith({
      to: "/participant/applications/$applicationId/transport",
      params: { applicationId: "app-1" },
      hash: "transport-term-1",
    })
  })

  it("discards a cached ride and its pending refresh before opening the transport choice", async () => {
    serve([
      notification("removed", {
        type: "REQUEST",
        kind: "TRANSPORT_REMOVED",
        params: { ...notification("removed").params, termId: "term-1" },
      }),
    ])
    const client = renderCenter()
    const transportKey = applicationKeys.transport("app-1")
    const detailKey = participantKeys.application("app-1")
    const oldOffer = { selectedTransportId: "deleted" }
    client.setQueryData(transportKey, oldOffer)
    client.setQueryData(detailKey, { transportDecided: true })
    const unsubscribe = new QueryObserver(client, {
      queryKey: detailKey,
      staleTime: Infinity,
      queryFn: () => ({ transportDecided: false }),
    }).subscribe(vi.fn())
    const stale = Promise.withResolvers<typeof oldOffer>()
    const aborted = vi.fn()
    const refresh = client.prefetchQuery({
      queryKey: transportKey,
      queryFn: ({ signal }) => {
        signal.addEventListener("abort", aborted)
        return stale.promise
      },
    })
    const panel = within(await open())
    await userEvent.click(await panel.findByRole("button", { name: /Choose transport/ }))

    expect(post).toHaveBeenCalledWith("notifications/removed/read")
    expect(navigate).toHaveBeenCalledWith({
      to: "/participant/applications/$applicationId/transport",
      params: { applicationId: "app-1" },
      hash: "transport-term-1",
    })
    expect(aborted).toHaveBeenCalledOnce()
    expect(client.getQueryData(transportKey)).toBeUndefined()
    await waitFor(() => expect(client.getQueryData(detailKey)).toEqual({ transportDecided: false }))
    unsubscribe()

    const freshOffer = { selectedTransportId: null }
    await client.fetchQuery({ queryKey: transportKey, queryFn: () => freshOffer })
    stale.resolve(oldOffer)
    await refresh
    expect(client.getQueryData(transportKey)).toEqual(freshOffer)
  })

  it.each([
    [
      { termName: "Swimming", termNumber: 7 },
      { termName: "Climbing", termNumber: 3 },
      "Swimming · Term 7",
      /Climbing · Term\s3.*Choose transport/,
    ],
    [{ termNumber: 7 }, { termNumber: 3 }, "Term 7", /Term\s3.*Choose transport/],
    [
      { termNumber: 7 },
      { termName: "Term 7", termNumber: 9 },
      "Term 7",
      /Term 7 · Term\s9.*Choose transport/,
    ],
  ] as const)(
    "distinguishes removed own transport on same-date terms %s and %s",
    async (first, second, firstLabel, secondLabel) => {
      serve(
        [first, second].map((term, index) =>
          notification(`n${index + 1}`, {
            type: "REQUEST",
            kind: "TRANSPORT_REMOVED",
            params: { ...notification("n1").params, termId: `term-${index + 1}`, ...term },
          }),
        ),
      )
      renderCenter()
      const panel = within(await open())
      expect(
        await panel.findByText(
          `Adam Dvořák · 12–18 Jul 2027 · ${firstLabel} · Letní kemp Lipno 2027`,
        ),
      ).toBeVisible()
      await userEvent.click(panel.getByRole("button", { name: secondLabel }))
      expect(navigate).toHaveBeenCalledWith({
        to: "/participant/applications/$applicationId/transport",
        params: { applicationId: "app-1" },
        hash: "transport-term-2",
      })
    },
  )

  it("opens an edited application in the organizer area", async () => {
    serve([
      notification("n1", {
        type: "REQUEST",
        kind: "APPLICATION_EDITED",
        applicationId: "app-7",
        params: {
          eventId: "event-3",
          eventName: "Letní kemp Lipno 2027",
          participantName: "Adam Dvořák",
        },
      }),
    ])
    renderCenter(undefined, "organizer")
    const panel = within(await open())

    expect(await panel.findByText("The applicant edited an application")).toBeVisible()
    await userEvent.click(panel.getByRole("button", { name: /Application detail/ }))

    expect(post).toHaveBeenCalledWith("notifications/n1/read")
    expect(navigate).toHaveBeenCalledWith({
      to: "/organizer/events/$eventId/applications/$applicationId",
      params: { eventId: "event-3", applicationId: "app-7" },
    })
  })

  it("falls back to the events list when an organizer notification has no event", async () => {
    serve([
      notification("n1", {
        type: "REQUEST",
        kind: "APPLICATION_EDITED",
        applicationId: "app-7",
        params: { eventName: "Letní kemp Lipno 2027", participantName: "Adam Dvořák" },
      }),
    ])
    renderCenter(undefined, "organizer")
    const panel = within(await open())

    await userEvent.click(await panel.findByRole("button", { name: /Application detail/ }))

    expect(post).toHaveBeenCalledWith("notifications/n1/read")
    expect(navigate).toHaveBeenCalledWith({ to: "/organizer/events" })
  })

  // Both areas share the shell without a top bar (Figma F4 and F5), so the bell is next to the logo.
  it.each(["participant", "organizer"] as const)(
    "is a modal that fits the screen at 360 px (%s)",
    async (area) => {
      window.innerWidth = 360
      serve([notification("1")])
      renderCenter(undefined, area)
      const dialog = await open()

      // At 360 px the panel is a card under the header that fits the screen and scrolls; from `lg` up
      // it is a card next to the sidebar, by the bell.
      expect(dialog).toHaveClass(
        "top-16",
        "max-h-[calc(100svh-5rem)]",
        "overflow-hidden",
        "lg:left-62",
      )
      expect(
        await within(dialog).findByRole("button", { name: /Application detail/ }),
      ).toBeVisible()
    },
  )

  it("marks the delivery notification as read and opens its event’s undelivered emails", async () => {
    serve([
      notification("delivery", {
        type: "EMAIL_DELIVERY",
        kind: "EMAIL_DELIVERY_ISSUE",
        applicationId: null,
        params: { eventId: "event-2", eventName: "Summer camp", participantName: "", count: 30 },
      }),
    ])
    renderCenter(undefined, "organizer")
    const dialog = await open()
    const row = await within(dialog).findByRole("button", {
      name: /Summer camp · Undelivered emails: 30.*Open undelivered emails/,
    })
    expect(row.textContent?.match(/Summer camp/g)).toHaveLength(1)
    await userEvent.click(row)
    await waitFor(() => expect(post).toHaveBeenCalledWith("notifications/delivery/read"))
    expect(navigate).toHaveBeenCalledWith({
      to: "/organizer/events/$eventId/email-delivery-issues",
      params: { eventId: "event-2" },
    })
  })
})
