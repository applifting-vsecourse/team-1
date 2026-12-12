import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { PaymentQrDownload } from "@/components/molecules/PaymentQrDownload"

const { toDataURL } = vi.hoisted(() => ({
  toDataURL: vi.fn(() => Promise.resolve("data:image/png;base64,qr")),
}))
vi.mock("qrcode", () => ({ default: { toDataURL } }))

const renderQr = (layout?: "payment" | "confirmation") =>
  render(
    <PaymentQrDownload
      spayd="SPD*1.0*ACC:CZ0000000000000000000000*AM:4500.00*X-VS:166000"
      variableSymbol="166000"
      layout={layout}
    />,
  )

describe("PaymentQrDownload", () => {
  it("stacks the large code above the button by default", async () => {
    renderQr()

    const image = await screen.findByRole("img", { name: "QR code for the combined payment" })
    expect(image).toHaveClass("size-36")
    expect(image).not.toHaveClass("hidden")
    expect(image.parentElement).toHaveClass("flex-col")
    expect(
      screen.getByRole("button", { name: "Download QR code" }).querySelector("svg"),
    ).not.toBeNull()
  })

  it("places the confirmation download below the code at every width", async () => {
    renderQr("confirmation")

    const image = await screen.findByRole("img", { name: "QR code for the combined payment" })
    const button = screen.getByRole("button", { name: "Download QR code" })
    expect(image.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(image.parentElement).toHaveClass("flex-col", "items-center")
    expect(button).toBeEnabled()
    expect(button.querySelector("svg")).not.toBeNull()
  })
})
