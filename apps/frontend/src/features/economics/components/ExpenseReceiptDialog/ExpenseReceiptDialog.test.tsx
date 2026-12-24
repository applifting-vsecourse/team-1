import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vitest"

import { ExpenseReceiptDialog } from "./ExpenseReceiptDialog"

const receiptPath = "/organizer/events/event/expenses/expense/receipts/first"

const pdfReceipt = { id: "first", fileName: "receipt.pdf", contentType: "application/pdf" }
const imageReceipt = { id: "second", fileName: "receipt.png", contentType: "image/png" }

function renderDialog(receipts = [pdfReceipt]) {
  render(
    <ExpenseReceiptDialog
      eventId="event"
      expenseId="expense"
      name="Venue rental"
      receipts={receipts}
      className=""
    />,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it.each([401, 404])(
  "shows a download error inside the receipt dialog after HTTP %i",
  async (status) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => Promise.resolve(new Response(null, { status }))),
    )
    const user = userEvent.setup()
    renderDialog()
    await user.click(screen.getByRole("button", { name: "Receipt · Venue rental" }))
    await user.click(screen.getByRole("button", { name: "Download" }))
    expect(await screen.findByText("The receipt could not be downloaded.")).toBeVisible()
    expect(screen.getByRole("dialog")).toBeVisible()
    expect(screen.getByRole("button", { name: "Download" })).toBeEnabled()
  },
)

it("opens a PDF at the receipt endpoint and downloads it with the server filename", async () => {
  const fetch = vi.fn().mockImplementation(() =>
    Promise.resolve(
      new Response("%PDF-1.4", {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": "inline; filename*=UTF-8''%C3%BA%C4%8Dtenka.pdf",
        },
      }),
    ),
  )
  vi.stubGlobal("fetch", fetch)
  const createObjectURL = vi.fn().mockReturnValue("blob:receipt")
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = createObjectURL
      static revokeObjectURL = vi.fn()
    },
  )
  const activateDownload = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function (this: HTMLAnchorElement) {
      expect(this).toHaveAttribute("download", "účtenka.pdf")
      expect(this).toHaveAttribute("href", "blob:receipt")
    })
  const user = userEvent.setup()
  renderDialog()
  await user.click(screen.getByRole("button", { name: "Receipt · Venue rental" }))
  const open = await screen.findByRole("link", { name: "Open PDF in a new tab" })
  expect(open.getAttribute("href")).toContain(receiptPath)
  expect(open).toHaveAttribute("target", "_blank")
  await user.click(screen.getByRole("button", { name: "Download" }))
  await vi.waitFor(() => expect(activateDownload).toHaveBeenCalledOnce())
  expect(createObjectURL).toHaveBeenCalledOnce()
  expect(fetch).toHaveBeenCalledTimes(2)
})

it("shows the selected receipt and ignores preview responses from a previous selection", async () => {
  const firstPreview = Promise.withResolvers<Response>()
  let firstSignal: AbortSignal | undefined
  const fetch = vi.fn((request: Request) => {
    if (request.url.endsWith("/first")) {
      if (!firstSignal) {
        firstSignal = request.signal
        return firstPreview.promise
      }
      return Promise.resolve(
        new Response("%PDF-1.4", { headers: { "Content-Type": "application/pdf" } }),
      )
    }
    return Promise.resolve(new Response("image", { headers: { "Content-Type": "image/png" } }))
  })
  vi.stubGlobal("fetch", fetch)
  const revokeObjectURL = vi.fn()
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = vi.fn().mockReturnValue("blob:current")
      static revokeObjectURL = revokeObjectURL
    },
  )
  const user = userEvent.setup()
  renderDialog([pdfReceipt, imageReceipt])
  const trigger = screen.getByRole("button", { name: "Receipts · Venue rental" })
  await user.click(trigger)

  const dialog = within(screen.getByRole("dialog"))
  const previous = dialog.getByRole("button", { name: "Previous" })
  const next = dialog.getByRole("button", { name: "Next" })
  expect(previous).toBeDisabled()
  expect(dialog.getByText("1 / 2")).toBeVisible()

  await user.click(next)
  expect(firstSignal?.aborted).toBe(true)
  expect(next).toBeDisabled()
  expect(dialog.getByText("2 / 2")).toBeVisible()
  expect(dialog.getByText("receipt.png")).toBeVisible()
  expect(await dialog.findByRole("img", { name: "receipt.png" })).toHaveAttribute(
    "src",
    "blob:current",
  )
  expect(dialog.getByRole("link", { name: "Open in a new tab" })).toHaveAttribute(
    "href",
    expect.stringMatching(/\/receipts\/second$/),
  )

  await act(async () => {
    firstPreview.resolve(
      new Response("%PDF-1.4", { headers: { "Content-Type": "application/pdf" } }),
    )
    await firstPreview.promise
  })
  expect(dialog.queryByRole("link", { name: "Open PDF in a new tab" })).not.toBeInTheDocument()

  await user.click(previous)
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:current")
  expect(await dialog.findByRole("link", { name: "Open PDF in a new tab" })).toBeVisible()
  await user.click(next)
  expect(await dialog.findByRole("img", { name: "receipt.png" })).toBeVisible()

  await user.keyboard("{Escape}")
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  await user.click(trigger)
  expect(screen.getByText("1 / 2")).toBeVisible()
})
