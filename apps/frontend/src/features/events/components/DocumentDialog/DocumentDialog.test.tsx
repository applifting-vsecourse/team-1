import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { MAX_DOCUMENT_BYTES } from "@/lib/documents"

import { saveEventDocument, type EventDocument } from "@/features/events/api/documents"
import { DocumentDialog } from "@/features/events/components/DocumentDialog/DocumentDialog"

vi.mock("@/features/events/api/documents", () => ({ saveEventDocument: vi.fn() }))
const save = vi.mocked(saveEventDocument)

const stored: EventDocument = {
  id: "d1",
  name: "Health form",
  dueDate: "2027-06-01",
  hasForm: true,
  formFileName: "health.pdf",
  acceptsUpload: true,
  uploadedCount: 0,
}
const pdf = (name = "form.pdf") => new File(["x"], name, { type: "application/pdf" })

function setup(document: EventDocument | null = null) {
  const onSaved = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DocumentDialog
        eventId="e1"
        document={document}
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    </QueryClientProvider>,
  )
  return { onSaved, user: userEvent.setup() }
}
const pick = (file: File) =>
  fireEvent.change(screen.getByTestId("document-form-input"), { target: { files: [file] } })

beforeEach(() => {
  save.mockReset()
  save.mockResolvedValue(undefined)
})

describe("DocumentDialog", () => {
  it("asks for a name and a real date before it saves", async () => {
    const { user } = setup()
    await user.type(screen.getByLabelText("Deadline (optional)"), "nonsense")
    await user.click(screen.getByRole("button", { name: "Save" }))
    expect(screen.getAllByRole("alert")).toHaveLength(2)
    expect(save).not.toHaveBeenCalled()
  })

  it("adds a document with its form", async () => {
    const { user, onSaved } = setup()
    await user.type(screen.getByLabelText("Document name"), "  Consent ")
    const file = pdf()
    pick(file)
    expect(screen.getByText("form.pdf")).toBeInTheDocument()
    await user.click(screen.getByRole("switch"))
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
    expect(save).toHaveBeenCalledExactlyOnceWith(
      "e1",
      null,
      { name: "Consent", dueDate: null, acceptsUpload: true },
      file,
    )
  })

  it("removes the stored form of an edited document", async () => {
    const { user, onSaved } = setup(stored)
    expect(screen.getByText("health.pdf")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /remove/i }))
    expect(screen.queryByText("health.pdf")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
    expect(save).toHaveBeenCalledExactlyOnceWith(
      "e1",
      "d1",
      { name: "Health form", dueDate: "2027-06-01", acceptsUpload: true, removeForm: true },
      null,
    )
  })

  it("refuses a file that is not a PDF or is too large and keeps the stored form", () => {
    setup(stored)
    pick(new File(["x"], "photo.png", { type: "image/png" }))
    expect(screen.getByRole("alert")).toBeInTheDocument()
    const large = pdf("large.pdf")
    Object.defineProperty(large, "size", { value: MAX_DOCUMENT_BYTES + 1 })
    pick(large)
    expect(screen.getByRole("alert")).toBeInTheDocument()
    expect(screen.getByText("health.pdf")).toBeInTheDocument()
  })

  it("shows why saving failed and stays open", async () => {
    save.mockRejectedValueOnce(new Error("Server is down"))
    const { user, onSaved } = setup(stored)
    await user.click(screen.getByRole("button", { name: "Save" }))
    expect(await screen.findByText("Server is down")).toBeInTheDocument()
    expect(onSaved).not.toHaveBeenCalled()
  })
})
