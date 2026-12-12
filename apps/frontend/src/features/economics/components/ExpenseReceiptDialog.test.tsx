import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vitest"

import { ExpenseReceiptDialog } from "./ExpenseReceiptDialog"

const receiptPath = "/organizer/events/event/expenses/expense/receipt"

function renderDialog() {
  render(
    <ExpenseReceiptDialog
      eventId="event"
      expenseId="expense"
      name="Venue rental"
      fileName="receipt.pdf"
      contentType="application/pdf"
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
