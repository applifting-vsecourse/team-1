import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { DocumentState } from "@/lib/documents"

import { ApplicationDocuments } from "@/features/event-overview/components/ApplicationDocuments"

const { get, post, put, del } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}))
vi.mock("@/lib/api-client", async () => ({
  ...(await vi.importActual<object>("@/lib/api-client")),
  api: { get, post, put, delete: del },
}))

const base: DocumentState = {
  id: "d1",
  name: "Bezinfekčnost",
  dueDate: "2027-06-15",
  hasForm: true,
  formFileName: "form.pdf",
  acceptsUpload: true,
  paperSubmittedAt: null,
  paperSubmittedBy: null,
  upload: null,
  progress: "MISSING",
  isOverdue: false,
  canUpload: true,
  canRemove: false,
}
const pending: DocumentState = {
  ...base,
  progress: "PENDING_REVIEW",
  upload: {
    fileName: "potvrzeni.pdf",
    contentType: "application/pdf",
    uploadedAt: "2027-06-01T10:00:00.000Z",
    status: "PENDING_REVIEW",
    returnReason: null,
  },
}

function renderDocuments(documents: DocumentState[]) {
  get.mockReturnValue({ json: () => Promise.resolve(documents) })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ApplicationDocuments applicationId="a1" />
    </QueryClientProvider>,
  )
}

const openMenu = async () =>
  userEvent.click(await screen.findByRole("button", { name: /^Actions: / }))

describe("ApplicationDocuments", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    put.mockResolvedValue({})
    post.mockResolvedValue({})
    del.mockResolvedValue({})
  })

  it("shows a missing document with its deadline and records the paper", async () => {
    renderDocuments([base])
    expect(await screen.findByText("Bezinfekčnost")).toBeVisible()
    expect(screen.getByText(/Hand in by/)).toBeVisible()
    expect(screen.getByText("Not uploaded")).toBeVisible()
    await userEvent.click(screen.getByRole("button", { name: /Mark as handed in/ }))
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("organizer/applications/a1/documents/d1/paper", {
        json: { isSubmitted: true },
      }),
    )
  })

  it("flags a missing document past its deadline", async () => {
    renderDocuments([{ ...base, isOverdue: true }])
    expect(await screen.findByText("Overdue")).toBeVisible()
  })

  it("accepts an uploaded file", async () => {
    renderDocuments([pending])
    expect(await screen.findByText("Awaiting review")).toBeVisible()
    await userEvent.click(screen.getByRole("button", { name: /^Accept/ }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("organizer/applications/a1/documents/d1/accept"),
    )
  })

  it("asks for a reason before returning a document", async () => {
    renderDocuments([pending])
    await openMenu()
    await userEvent.click(screen.getByRole("menuitem", { name: "Return" }))
    await userEvent.click(screen.getByRole("button", { name: "Return document" }))
    expect(await screen.findByText("Write the reason for returning it.")).toBeVisible()
    expect(post).not.toHaveBeenCalled()
    await userEvent.type(screen.getByLabelText("Reason for returning"), "Unreadable scan")
    await userEvent.click(screen.getByRole("button", { name: "Return document" }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("organizer/applications/a1/documents/d1/return", {
        json: { reason: "Unreadable scan" },
      }),
    )
  })

  it("hides the overdue chip of a returned document", async () => {
    renderDocuments([
      {
        ...pending,
        progress: "RETURNED",
        isOverdue: true,
        upload: { ...pending.upload!, status: "RETURNED", returnReason: "Chybí razítko" },
      },
    ])
    expect(await screen.findByText("Returned")).toBeVisible()
    expect(screen.queryByText("Overdue")).toBeNull()
  })

  it("deletes the uploaded file after a confirmation", async () => {
    renderDocuments([pending])
    await openMenu()
    await userEvent.click(screen.getByRole("menuitem", { name: "Delete" }))
    expect(del).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("button", { name: "Delete file" }))
    await waitFor(() =>
      expect(del).toHaveBeenCalledWith("organizer/applications/a1/documents/d1/file"),
    )
  })

  it("lets the organizer cancel the recorded paper", async () => {
    renderDocuments([
      {
        ...base,
        progress: "HANDED_IN",
        paperSubmittedAt: "2027-06-02T08:00:00.000Z",
        paperSubmittedBy: "Eva Nováková",
      },
    ])
    expect(await screen.findByText(/Eva Nováková/)).toBeVisible()
    await openMenu()
    await userEvent.click(screen.getByRole("menuitem", { name: /Cancel hand-in/ }))
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("organizer/applications/a1/documents/d1/paper", {
        json: { isSubmitted: false },
      }),
    )
  })
})
