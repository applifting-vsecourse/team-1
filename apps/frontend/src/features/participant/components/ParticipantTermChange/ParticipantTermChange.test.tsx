import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest"

import type { MyApplication } from "@/features/participant/api/applications"
import { participantApplicationKeys } from "@/features/participant/api/queryKeys"
import { ParticipantTermChange } from "@/features/participant/components/ParticipantTermChange/ParticipantTermChange"

const { get, put, post } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }))
vi.mock("@/lib/api-client", () => ({
  api: { get, put, post },
  apiErrorCode: (error: { code?: string }) => error.code,
}))

const term = (
  id: string,
  isSelected: boolean,
  payment: Partial<
    Record<
      | "paidCzk"
      | "owedBeforeCancellationCzk"
      | "owedAfterChangeCzk"
      | "overpaymentAfterCancellationCzk",
      number
    >
  > = {},
) => ({
  id,
  name: id,
  startsOn: "2027-07-04",
  endsOn: "2027-07-10",
  priceCzk: 4500,
  owedAfterChangeCzk: 0,
  paidCzk: 0,
  owedBeforeCancellationCzk: 0,
  owedAfterCancellationCzk: 0,
  overpaymentAfterCancellationCzk: 0,
  selected: isSelected,
  canReplace: true,
  ...payment,
})

const application = {
  id: "a1",
  eventName: "Camp",
  firstName: "Jana",
  lastName: "Nováková",
  modules: { payments: true, documentsLogistics: true, economics: true },
  terms: [{ termId: "t1", status: "CONFIRMED" }],
} as unknown as MyApplication

const withStatus = (status: string) =>
  ({ ...application, terms: [{ termId: "t1", status }] }) as unknown as MyApplication

function setup(
  terms: (ReturnType<typeof term> & { statusAfterChange?: string })[],
  {
    mode = "change",
    isImmediate = false,
    status = "CONFIRMED",
    hasPayments = true,
  }: {
    mode?: "change" | "cancel"
    isImmediate?: boolean
    status?: string
    hasPayments?: boolean
  } = {},
) {
  get.mockReturnValue({
    json: () => Promise.resolve({ canChangeImmediately: isImmediate, terms }),
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ParticipantTermChange
        application={{
          ...withStatus(status),
          modules: { payments: hasPayments, documentsLogistics: true, economics: true },
        }}
        mode={mode}
        onClose={vi.fn()}
      />
    </QueryClientProvider>,
  )
  return client
}

describe("ParticipantTermChange", () => {
  it("disables replacement when the only source has already started", async () => {
    setup([{ ...term("t1", true), canReplace: false }, term("t2", false)])
    const target = await screen.findByRole("combobox", { name: "New term" })
    expect(target).toBeDisabled()
    expect(target).toHaveTextContent("No other term is available.")
  })

  beforeEach(() => {
    get.mockReset()
    put.mockReset()
    post.mockReset()
  })

  it("keeps the new-term field disabled and opens no empty panel when no other term exists", async () => {
    setup([term("t1", true)])

    const trigger = await screen.findByRole("combobox", { name: "New term" })
    expect(trigger).toBeDisabled()
    expect(trigger).toHaveTextContent("No other term is available.")

    await userEvent.click(trigger)
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Send request" })).toBeDisabled()
  })

  it("lets the participant open the new-term field when another term exists", async () => {
    setup([term("t1", true), term("t2", false)])

    expect(await screen.findByRole("combobox", { name: "New term" })).toBeEnabled()
  })

  it.each([
    ["CONFIRMED", "Your place will be confirmed."],
    ["WAITLISTED", "You’ll be on the waitlist. A place is not guaranteed."],
    ["TO_EVALUATE", "Your application will await evaluation."],
  ])("shows %s even without payments", async (statusAfterChange, message) => {
    setup([term("t1", true), { ...term("t2", false), statusAfterChange }], {
      isImmediate: true,
      hasPayments: false,
    })
    expect(await screen.findByText(message)).toBeVisible()
    expect(screen.getByText(/This cannot be undone/)).toBeVisible()
  })

  it("updates the outcome when another target is chosen", async () => {
    setup(
      [
        term("t1", true),
        { ...term("t2", false), statusAfterChange: "CONFIRMED" },
        { ...term("t3", false), statusAfterChange: "WAITLISTED" },
      ],
      { isImmediate: true },
    )
    expect(await screen.findByText("Your place will be confirmed.")).toBeVisible()
    const user = userEvent.setup()
    await user.click(screen.getByRole("combobox", { name: "New term" }))
    await user.click(await screen.findByRole("option", { name: /t3/ }))
    expect(screen.getByText(/You’ll be on the waitlist/)).toBeVisible()
    expect(screen.queryByText("Your place will be confirmed.")).toBeNull()
  })

  it("sends the confirmed swap even if the options refresh while offline", async () => {
    const user = userEvent.setup()
    const current = [term("t1", true), term("t2", true)]
    const client = setup([...current, { ...term("t3", false), statusAfterChange: "CONFIRMED" }], {
      isImmediate: true,
    })
    const source = await screen.findByRole("combobox", { name: "Original term" })
    const target = screen.getByRole("combobox", { name: "New term" })
    expect(screen.getByText("Your place will be confirmed.")).toBeVisible()
    const conflict = Object.assign(new Error("The outcome has changed."), {
      code: "TERM_CHANGE_OUTCOME_CHANGED",
    })
    put.mockReturnValueOnce({ json: () => Promise.reject(conflict) })

    onlineManager.setOnline(false)
    onTestFinished(() => onlineManager.setOnline(true))
    await user.click(screen.getByRole("button", { name: "Confirm change" }))
    await waitFor(() => expect(target).toBeDisabled())
    expect(source).toBeDisabled()
    expect(put).not.toHaveBeenCalled()

    client.setQueryData(participantApplicationKeys.changeOptions(application.id), {
      canChangeImmediately: true,
      terms: [...current, { ...term("t4", false), statusAfterChange: "WAITLISTED" }],
    })
    expect(await screen.findByText(/You’ll be on the waitlist/)).toBeVisible()
    onlineManager.setOnline(true)
    expect(await screen.findByText(conflict.message)).toBeVisible()
    expect(put).toHaveBeenCalledExactlyOnceWith("participant/applications/a1/terms", {
      json: {
        termIds: ["t2", "t3"],
        expectedCurrentTermIds: ["t1", "t2"],
        expectedOutcomes: [{ termId: "t3", status: "CONFIRMED" }],
        expectedRemovedTerms: [{ termId: "t1", status: "CONFIRMED" }],
      },
    })
    expect(target).toBeEnabled()
    expect(source).toBeEnabled()
  })

  it.each([
    [true, "Confirm cancellation", "terms"],
    [false, "Send request", "change-requests"],
  ] as const)(
    "keeps the confirmed cancellation and scope until reconnect, immediate=%s",
    async (isImmediate, button, endpoint) => {
      const user = userEvent.setup()
      const client = setup([term("t1", true), term("t2", true)], { mode: "cancel", isImmediate })
      const scope = await screen.findByRole("combobox", { name: "What do you want to cancel?" })
      await user.click(scope)
      await user.click(await screen.findByRole("option", { name: "Only t1" }))
      const conflict = Object.assign(new Error("The terms have changed."), {
        code: "TERM_SELECTION_CHANGED",
      })
      const submit = isImmediate ? put : post
      submit.mockReturnValueOnce({ json: () => Promise.reject(conflict) })

      onlineManager.setOnline(false)
      onTestFinished(() => onlineManager.setOnline(true))
      await user.click(screen.getByRole("button", { name: button }))
      await waitFor(() => expect(scope).toBeDisabled())
      expect(submit).not.toHaveBeenCalled()

      client.setQueryData(participantApplicationKeys.changeOptions(application.id), {
        canChangeImmediately: !isImmediate,
        terms: [term("t2", true)],
      })
      await waitFor(() => expect(scope).toHaveAttribute("data-placeholder"))
      onlineManager.setOnline(true)
      expect(await screen.findByText(conflict.message)).toBeVisible()
      expect(submit).toHaveBeenCalledExactlyOnceWith(`participant/applications/a1/${endpoint}`, {
        json: { termIds: ["t2"], expectedCurrentTermIds: ["t1", "t2"] },
      })
      expect(isImmediate ? post : put).not.toHaveBeenCalled()
      expect(scope).toBeEnabled()
    },
  )

  it.each([
    [true, "Confirm cancellation"],
    [false, "Send request"],
  ] as const)("requires a cancellation choice, immediate=%s", async (isImmediate, button) => {
    setup([term("t1", true), term("t2", true)], { mode: "cancel", isImmediate })
    const select = await screen.findByRole("combobox", { name: "What do you want to cancel?" })
    expect(select).toHaveAttribute("data-placeholder")
    expect(screen.getByRole("button", { name: button })).toBeDisabled()
    await userEvent.click(select)
    await userEvent.click(await screen.findByRole("option", { name: "Whole application" }))
    expect(screen.getByRole("button", { name: button })).toBeEnabled()
  })

  it.each([
    [true, "Confirm cancellation"],
    [false, "Send request"],
  ] as const)(
    "never transfers a cancellation to the last remaining term, immediate=%s",
    async (isImmediate, button) => {
      const user = userEvent.setup()
      const client = setup([term("t1", true), term("t2", true)], { mode: "cancel", isImmediate })
      const select = await screen.findByRole("combobox", { name: "What do you want to cancel?" })
      await user.click(select)
      await user.click(await screen.findByRole("option", { name: "Only t1" }))
      const submit = screen.getByRole("button", { name: button })
      expect(submit).toBeEnabled()

      client.setQueryData(participantApplicationKeys.changeOptions(application.id), {
        canChangeImmediately: isImmediate,
        terms: [term("t2", true)],
      })
      await waitFor(() => expect(submit).toBeDisabled())
      expect(select).toHaveAttribute("data-placeholder")
      expect(screen.queryByText(/t2 · /)).toBeNull()

      await user.click(select)
      await user.click(await screen.findByRole("option", { name: "Only t2" }))
      expect(submit).toBeEnabled()
      expect(screen.getByText(/t2 · /)).toBeVisible()
    },
  )

  it.each(["Summer Camp", "Summer  Camp"])(
    "distinguishes %j by date even without Map.groupBy",
    async (name) => {
      const groupBy = Object.getOwnPropertyDescriptor(Map, "groupBy")
      if (groupBy) {
        onTestFinished(() => {
          Object.defineProperty(Map, "groupBy", groupBy)
        })
        Reflect.deleteProperty(Map, "groupBy")
      }

      setup(
        [
          { ...term("t1", true), name: "Summer Camp" },
          { ...term("t2", true), name, startsOn: "2027-07-11", endsOn: "2027-07-17" },
          term("t3", true),
        ],
        { mode: "cancel" },
      )
      await userEvent.click(
        await screen.findByRole("combobox", { name: "What do you want to cancel?" }),
      )
      expect(
        await screen.findByRole("option", { name: "Only Summer Camp · 4–10 Jul 2027" }),
      ).toBeVisible()
      expect(
        screen.getByRole("option", { name: "Only Summer Camp · 11–17 Jul 2027" }),
      ).toBeVisible()
      expect(screen.getByRole("option", { name: "Only t3" })).toBeVisible()
    },
  )

  it("only skips the cancellation choice for the original single term", async () => {
    const client = setup([term("t1", true)], { mode: "cancel", isImmediate: true })
    const submit = await screen.findByRole("button", { name: "Confirm cancellation" })
    expect(submit).toBeEnabled()
    client.setQueryData(participantApplicationKeys.changeOptions(application.id), {
      canChangeImmediately: true,
      terms: [term("t2", true)],
    })
    expect(await screen.findByRole("combobox")).toHaveAttribute("data-placeholder")
    expect(submit).toBeDisabled()
  })

  it("shows no payment impact when the event has no Platby module", async () => {
    setup([term("t1", true)], { mode: "cancel", isImmediate: true, hasPayments: false })

    expect(await screen.findByText(/t1 · /)).toBeVisible()
    expect(screen.queryByRole("combobox")).toBeNull()
    expect(screen.getByRole("button", { name: "Confirm cancellation" })).toBeEnabled()
    expect(screen.queryByText(/paid anything yet/)).toBeNull()
  })

  describe("payment impact", () => {
    const paid = {
      paidCzk: 4900,
      owedBeforeCancellationCzk: 0,
      overpaymentAfterCancellationCzk: 4900,
    }

    it("tells an applicant who paid nothing that there is nothing to settle and warns only about the bed", async () => {
      setup([term("t1", true)], { mode: "cancel", isImmediate: true })

      expect(
        await screen.findByText("You haven’t paid anything yet, so there is nothing to settle."),
      ).toBeVisible()
      expect(screen.getByText("Your bed is released immediately after you confirm")).toBeVisible()
      expect(screen.queryByText(/refund/i)).not.toBeInTheDocument()
    })

    it("shows the paid amount and one warning block when a paid term is cancelled", async () => {
      setup([term("t1", true, paid)], { mode: "cancel", isImmediate: true })

      expect(await screen.findByText(/You paid/)).toHaveTextContent("CZK 4,900")
      expect(screen.getByText("What happens after you confirm")).toBeVisible()
      expect(screen.getByText("Your bed is released immediately.")).toBeVisible()
      expect(screen.getByText(/Paid money is not refunded automatically/)).toBeVisible()
      expect(screen.queryByText(/overpayment|debt/i)).not.toBeInTheDocument()
    })

    it("shows the paid part of a partly paid term and that the rest is not needed", async () => {
      setup([term("t1", true, { paidCzk: 2000, owedBeforeCancellationCzk: 2900 })], {
        mode: "cancel",
        isImmediate: true,
      })

      expect(
        await screen.findByText(
          "You’ve paid CZK 2,000. Total price: CZK 4,900. You don’t need to pay the rest.",
        ),
      ).toBeVisible()
    })

    it("says payments do not apply to a waitlisted participant and shows no warning", async () => {
      setup([term("t1", true)], { mode: "cancel", isImmediate: true, status: "WAITLISTED" })

      expect(
        await screen.findByText("You are on the waitlist, so payments don’t apply."),
      ).toBeVisible()
      expect(screen.queryByText(/released/)).not.toBeInTheDocument()
    })

    it("puts the bed, the missing transfer and the refund into one warning when changing a paid term", async () => {
      setup([term("t1", true, paid), term("t2", false, { owedAfterChangeCzk: 5600 })], {
        mode: "change",
        isImmediate: true,
      })

      expect(await screen.findByText("What happens after you confirm")).toBeVisible()
      expect(
        screen.getByText("Your original bed is released immediately. This cannot be undone."),
      ).toBeVisible()
      expect(screen.getByText("Your payment is not moved to the new term.")).toBeVisible()
      expect(screen.getByText(/the organizer handles refunds/)).toBeVisible()
      expect(screen.getByText(/You will pay .* for the new term\./)).toHaveTextContent("CZK 5,600")
    })

    it("says the organizer decides when the cancellation needs approval", async () => {
      setup([term("t1", true, paid)], { mode: "cancel", isImmediate: false })

      expect(await screen.findByText("The organizer approves the request")).toBeVisible()
      expect(screen.getByText("The bed is released only after approval.")).toBeVisible()
      expect(screen.getByText(/nothing is refunded automatically/)).toBeVisible()
      expect(screen.getByText("Impact after approval")).toBeVisible()
    })
  })
})
