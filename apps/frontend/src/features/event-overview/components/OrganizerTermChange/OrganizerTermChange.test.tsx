import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HTTPError } from "ky"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { applicationKeys } from "@/lib/queryKeys"

import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { OrganizerTermChange } from "@/features/event-overview/components/OrganizerTermChange/OrganizerTermChange"

const { get, put } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))
vi.mock("@/lib/api-client", async () => ({
  ...(await vi.importActual<object>("@/lib/api-client")),
  api: { get, put },
}))

const options = [
  {
    id: "t1",
    name: "First",
    startsOn: "2027-07-12",
    endsOn: "2027-07-18",
    selected: true,
    canAdd: false,
  },
  {
    id: "t2",
    name: "Second",
    startsOn: "2027-07-19",
    endsOn: "2027-07-25",
    selected: false,
    canAdd: true,
  },
]
const application = {
  firstName: "Adam",
  lastName: "Dvořák",
  code: "0047",
}
const preview = (isFitting: boolean, paidCzk = 0) => ({
  gender: "MALE",
  newPriceCzk: 5600,
  amountToPayCzk: 5600,
  overpaymentCzk: 4900,
  added: [
    {
      termId: "t2",
      priceCzk: 5600,
      paidCzk,
      toPayCzk: Math.max(0, 5600 - paidCzk),
      overpaymentCzk: Math.max(0, paidCzk - 5600),
      fits: isFitting,
      genderCapacity: 50,
      genderFree: isFitting ? 2 : 0,
    },
  ],
  removed: [{ termId: "t1", paidCzk: 4900, overpaymentCzk: 4900 }],
})

function mockApi(isFitting: boolean, paidCzk = 0) {
  get.mockImplementation((path: string) => ({
    json: () =>
      Promise.resolve(
        path.endsWith("change-options")
          ? options
          : path.endsWith("change-preview")
            ? preview(isFitting, paidCzk)
            : application,
      ),
  }))
}

const original = {
  termId: "t1",
  name: "First",
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  status: "CONFIRMED",
  priceCzk: 4900,
} as TermStatusDetail

function setup(term: TermStatusDetail | null = original, hasPaymentDetail = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const transportKey = applicationKeys.transport("a1", "organizer")
  client.setQueryData(transportKey, [])
  render(
    <QueryClientProvider client={client}>
      <OrganizerTermChange
        applicationId="a1"
        application={hasPaymentDetail ? application : undefined}
        term={term}
      />
    </QueryClientProvider>,
  )
  return { client, transportKey }
}

async function pickNewTerm(user: ReturnType<typeof userEvent.setup>) {
  const dialog = await screen.findByRole("dialog")
  await user.click(within(dialog).getByRole("combobox"))
  await user.click(await screen.findByRole("option", { name: /Second/ }))
  return dialog
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("OrganizerTermChange", () => {
  it("ends the change when the last term on offer disappears, so it does not reopen", async () => {
    mockApi(true)
    const onClose = vi.fn()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <OrganizerTermChange
          applicationId="a1"
          application={application}
          term={original}
          onClose={onClose}
        />
      </QueryClientProvider>,
    )
    expect(await screen.findByRole("dialog")).toBeVisible()

    get.mockReturnValue({ json: () => Promise.resolve([options[0]]) })
    await client.invalidateQueries()
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    mockApi(true)
    await client.invalidateQueries()

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("shows the impact and saves the swapped selection", async () => {
    mockApi(true)
    put.mockReturnValue({
      json: () =>
        Promise.resolve({ changed: true, changedAt: "2026-11-05T14:30:00Z", changedByName: "Eva" }),
    })
    const { client, transportKey } = setup()
    const user = userEvent.setup()

    const dialog = await pickNewTerm(user)
    expect(await within(dialog).findByText("Free beds for men: 2 / 50")).toBeVisible()
    expect(within(dialog).getByText("Cancelled")).toBeVisible()
    expect(within(dialog).getByText("Confirmed")).toBeVisible()
    await user.click(within(dialog).getByRole("button", { name: "Confirm the term change" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(client.getQueryState(transportKey)?.isInvalidated).toBe(true))
    expect(put).toHaveBeenCalledWith("organizer/applications/a1/terms", {
      json: { termIds: ["t2"] },
    })
  })

  it("asks for a conscious confirmation when the new term is full", async () => {
    mockApi(false)
    put.mockReturnValue({
      json: () =>
        Promise.resolve({ changed: true, changedAt: "2026-11-05T14:30:00Z", changedByName: "Eva" }),
    })
    setup()
    const user = userEvent.setup()

    const dialog = await pickNewTerm(user)
    expect(await within(dialog).findByText("Occupancy (men): 50 / 50 → 51 / 50")).toBeVisible()
    const confirm = within(dialog).getByRole("button", { name: "Confirm the term change" })
    await user.click(confirm)
    const consent = within(dialog).getByRole("checkbox")
    expect(consent).toHaveAttribute("aria-invalid", "true")
    expect(put).not.toHaveBeenCalled()
    await user.click(consent)
    await user.click(confirm)

    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("organizer/applications/a1/terms", {
        json: { termIds: ["t2"], confirmOverCapacity: true },
      }),
    )
  })

  it("asks again when the server refuses because the term filled up meanwhile", async () => {
    mockApi(true)
    put.mockImplementation(() => {
      mockApi(false)
      return {
        json: () =>
          Promise.reject(
            Object.assign(
              new HTTPError(new Response(null, { status: 409 }), {} as never, {} as never),
              {
                code: "CAPACITY_EXCEEDED",
              },
            ),
          ),
      }
    })
    setup()
    const user = userEvent.setup()

    const dialog = await pickNewTerm(user)
    await within(dialog).findByText("Free beds for men: 2 / 50")
    // A change is information: a screen reader must not hear it as a warning.
    expect(within(dialog).getByRole("note")).toHaveTextContent("Payments are not transferred")
    const confirm = within(dialog).getByRole("button", { name: "Confirm the term change" })
    await user.click(confirm)

    expect(await within(dialog).findByText("Occupancy (men): 50 / 50 → 51 / 50")).toBeVisible()
    expect(within(dialog).getByRole("checkbox")).not.toBeChecked()
    await user.click(confirm)
    expect(within(dialog).getByRole("checkbox")).toHaveAttribute("aria-invalid", "true")
    expect(put).toHaveBeenCalledTimes(1)
  })

  it("shows the original price even without payment details and displays the returned overpayment", async () => {
    mockApi(true, 5700)
    setup(original, false)
    const dialog = within(await pickNewTerm(userEvent.setup()))
    expect(await dialog.findByRole("row", { name: /Price.*4,900.*5,600/ })).toBeVisible()
    expect(dialog.getByRole("row", { name: /Overpayment.*4,900.*100/ })).toBeVisible()
  })

  it("counts the payments kept in a term the application returns to", async () => {
    mockApi(true, 5600)
    setup()
    const user = userEvent.setup()

    const dialog = await pickNewTerm(user)
    const figure = async (label: string) =>
      (await within(dialog).findAllByText(label)).at(-1)!.parentElement!
    expect(await figure("Paid")).toHaveTextContent(/5,600/)
    expect(await figure("To pay")).toHaveTextContent(/CZK 0$/)
  })
})

it("previews and adds a term without replacing the active term", async () => {
  mockApi(true)
  put.mockReturnValue({
    json: () =>
      Promise.resolve({ changed: true, changedAt: "2026-11-05T14:30:00Z", changedByName: "Eva" }),
  })
  setup(null)
  const user = userEvent.setup()
  await user.click(await screen.findByRole("button", { name: "Add term" }))
  const dialog = await screen.findByRole("dialog")
  expect(within(dialog).queryByText("Adam Dvořák")).not.toBeInTheDocument()
  expect(dialog).not.toHaveAttribute("aria-describedby")
  await user.click(within(dialog).getByRole("combobox"))
  await user.click(await screen.findByRole("option", { name: /Second/ }))
  expect(await within(dialog).findByText(/Free beds · men/)).toBeVisible()
  expect(within(dialog).queryByText("Original term")).not.toBeInTheDocument()
  await user.click(within(dialog).getByRole("button", { name: "Add term" }))
  expect(get).toHaveBeenCalledWith("organizer/applications/a1/terms/change-preview", {
    searchParams: { termIds: "t2", addOnly: "true" },
  })
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith("organizer/applications/a1/terms", {
      json: { termIds: ["t2"], addOnly: true },
    }),
  )
})

it("restores the selected cancelled term without requiring an active term", async () => {
  get.mockImplementation((path: string) => ({
    json: () =>
      Promise.resolve(path.endsWith("change-options") ? [options[1]] : preview(true, 5600)),
  }))
  put.mockReturnValue({
    json: () =>
      Promise.resolve({ changed: true, changedAt: "2026-11-05T14:30:00Z", changedByName: "Eva" }),
  })
  setup({ ...original, ...options[1], termId: "t2", status: "CANCELLED" })
  const user = userEvent.setup()
  const dialog = await screen.findByRole("dialog")
  expect(await within(dialog).findByText(/Second/)).toBeVisible()
  expect(dialog).toHaveAccessibleDescription(/Adam Dvořák.*Second/)
  expect(within(dialog).queryByRole("combobox")).not.toBeInTheDocument()
  expect(within(dialog).getByText("To pay").parentElement).toHaveTextContent(/CZK 0$/)
  await user.click(within(dialog).getByRole("button", { name: "Restore term" }))
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith("organizer/applications/a1/terms", {
      json: { termIds: ["t2"], addOnly: true },
    }),
  )
})

it("requires confirmation in the same add dialog when there is no free bed", async () => {
  mockApi(false)
  put.mockReturnValue({
    json: () =>
      Promise.resolve({ changed: true, changedAt: "2026-11-05T14:30:00Z", changedByName: "Eva" }),
  })
  setup(null)
  const user = userEvent.setup()
  await user.click(await screen.findByRole("button", { name: "Add term" }))
  const dialog = within(screen.getByRole("dialog"))
  await user.click(dialog.getByRole("combobox", { name: "Term *" }))
  await user.click(await screen.findByRole("option", { name: /Second/ }))

  const consent = await dialog.findByRole("checkbox", {
    name: "I knowingly confirm the application over capacity.",
  })
  expect(dialog.getByText("Occupancy: 50 / 50 → 51 / 50")).toBeVisible()
  expect(dialog.getByRole("heading", { name: "Impact of the change" })).toBeVisible()
  const submit = dialog.getByRole("button", { name: "Add term" })
  await user.click(submit)
  expect(consent).toHaveAttribute("aria-invalid", "true")
  expect(
    dialog.getByText("Confirm that you are adding the application over capacity."),
  ).toBeVisible()
  expect(put).not.toHaveBeenCalled()

  await user.click(consent)
  expect(consent).not.toHaveAttribute("aria-invalid")
  await user.click(submit)
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith("organizer/applications/a1/terms", {
      json: { termIds: ["t2"], addOnly: true, confirmOverCapacity: true },
    }),
  )
})
