import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { notify } from "@/lib/notify"

import { BillingDetailsSection } from "@/features/organization-settings/components/BillingDetailsSection"

vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn(), error: vi.fn() } }))

const empty = {
  name: null,
  ico: null,
  dic: null,
  street: null,
  postalCode: null,
  city: null,
  missing: ["name", "street", "postalCode", "city"],
}
const filled = {
  name: "Skautský oddíl Jestřábi, z. s.",
  ico: "26543210",
  dic: null,
  street: "Lesní 48",
  postalCode: "602 00",
  city: "Brno",
  missing: [],
}

type Reply = { status?: number; body: object }

const sentBodies: Promise<string>[] = []

function renderSection(replies: { get: Reply; put?: Reply }) {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const method = input instanceof Request ? input.method : (init?.method ?? "GET")
    if (method === "PUT" && input instanceof Request) sentBodies.push(input.clone().text())
    const reply = method === "PUT" ? replies.put : replies.get
    return Promise.resolve(
      new Response(JSON.stringify(reply?.body), {
        status: reply?.status ?? 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <BillingDetailsSection organizationId="o1" />
    </QueryClientProvider>,
  )
  return fetchMock
}

async function fillRequired() {
  await userEvent.type(screen.getByLabelText("Name *"), "Skautský oddíl Jestřábi, z. s.")
  await userEvent.type(screen.getByLabelText("Street and number *"), "Lesní 48")
  await userEvent.type(screen.getByLabelText("Postal code *"), "60200")
  await userEvent.type(screen.getByLabelText("City *"), "Brno")
}

describe("BillingDetailsSection", () => {
  afterEach(() => {
    vi.restoreAllMocks()
    sentBodies.length = 0
  })

  it("offers to fill in details that are empty", async () => {
    renderSection({ get: { body: empty } })

    expect(await screen.findByText("Not filled in yet.")).toBeInTheDocument()
    expect(screen.getByText(/Optional/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Fill in" }))
    expect(screen.getByLabelText("Name *")).toHaveValue("")
    expect(screen.getByLabelText("City *")).toHaveAttribute("placeholder", "E.g. Brno")
    expect(screen.getByLabelText("Company ID")).toHaveAttribute("placeholder", "E.g. 26543210")
    expect(screen.getByLabelText("Name *")).toHaveAttribute("placeholder", "E.g. Klub Jestřábi")
    expect(screen.getByLabelText("Postal code *")).toHaveAttribute("placeholder", "E.g. 602 00")
    expect(screen.getByLabelText("Street and number *")).toHaveAttribute(
      "placeholder",
      "E.g. Lesní 48",
    )
    expect(screen.getByLabelText("VAT ID")).toHaveAttribute("placeholder", "E.g. CZ26543210")
  })

  it("shows the error of the ICO under its field and keeps what was typed", async () => {
    renderSection({
      get: { body: empty },
      put: { status: 400, body: { statusCode: 400, code: "BILLING_ICO_INVALID", message: "x" } },
    })

    await userEvent.click(await screen.findByRole("button", { name: "Fill in" }))
    await fillRequired()
    await userEvent.type(screen.getByLabelText("Company ID"), "2654321")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))

    const field = screen.getByLabelText("Company ID")
    await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true"))
    expect(screen.getByRole("alert")).toHaveTextContent("The company ID (IČO) has 8 digits.")
    expect(field).toHaveValue("2654321")
    expect(notify.success).not.toHaveBeenCalled()
  })

  it("saves, tells so and shows the saved details read only", async () => {
    renderSection({ get: { body: empty }, put: { body: filled } })

    await userEvent.click(await screen.findByRole("button", { name: "Fill in" }))
    await fillRequired()
    await userEvent.type(screen.getByLabelText("Company ID"), "26543210")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))

    expect(await screen.findByText("Lesní 48, 602 00 Brno")).toBeInTheDocument()
    expect(notify.success).toHaveBeenCalledWith("Billing details are saved.")
    expect(screen.getByText("Not filled in")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument()
    expect(JSON.parse((await Promise.all(sentBodies)).at(-1)!)).toMatchObject({
      name: "Skautský oddíl Jestřábi, z. s.",
      ico: "26543210",
      dic: null,
    })
  })

  it("shows details that are already saved and lets them be edited", async () => {
    renderSection({ get: { body: filled } })

    expect(await screen.findByText("26543210")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Edit" }))
    expect(screen.getByLabelText("Street and number *")).toHaveValue("Lesní 48")
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(screen.getByText("Lesní 48, 602 00 Brno")).toBeInTheDocument()
  })

  it("does not save without the name and the address, and cancels without errors", async () => {
    const fetchMock = renderSection({ get: { body: empty } })

    await userEvent.click(await screen.findByRole("button", { name: "Fill in" }))
    expect(screen.getByText("* Required fields")).toBeInTheDocument()
    for (const label of ["Name *", "Street and number *", "Postal code *", "City *"]) {
      expect(screen.getByLabelText(label)).toHaveAttribute("aria-required", "true")
    }
    expect(screen.getByLabelText("Company ID")).toHaveAttribute("aria-required", "false")
    await userEvent.type(screen.getByLabelText("Name *"), "   ")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))

    expect(screen.getAllByRole("alert")).toHaveLength(4)
    expect(screen.getByLabelText("City *")).toHaveAccessibleDescription("Fill in this field.")
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await userEvent.type(screen.getByLabelText("City *"), "Brno")
    expect(screen.getAllByRole("alert")).toHaveLength(3)

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(screen.getByText("Not filled in yet.")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Fill in" }))
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })
})
