import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { api } from "@/lib/api-client"

import type { PublicEvent } from "@/features/application-form/api/publicEvent"
import { ApplicationFormContainer } from "@/features/application-form/components/ApplicationFormContainer"

const { submitApplication, navigate } = vi.hoisted(() => ({
  submitApplication: vi.fn(),
  navigate: vi.fn(),
}))

vi.mock("@/features/application-form/api/submitApplication", () => ({ submitApplication }))
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }))

const event: PublicEvent = {
  name: "Summer camp 2027",
  description: null,
  location: null,
  registrationPaused: false,
  terms: [
    { id: "t1", name: "Week 1", startsOn: "2027-07-04", endsOn: "2027-07-10", priceCzk: 4500 },
    { id: "t2", name: "Week 2", startsOn: "2027-07-11", endsOn: "2027-07-17", priceCzk: 4900 },
  ],
}

// Radix's select and radio group measure and scroll things jsdom doesn't have.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  },
)
Element.prototype.hasPointerCapture = () => false
Element.prototype.scrollIntoView = vi.fn()

// Filling in the whole form takes a while on a busy machine.
vi.setConfig({ testTimeout: 20_000 })

const keyOf = (token: string) => `togena:application-draft:${token}`

const renderContainer = (token: string, detail = event, client = new QueryClient()) => {
  const ui = (currentToken: string) => (
    <QueryClientProvider client={client}>
      <ApplicationFormContainer
        token={currentToken}
        event={detail}
      />
    </QueryClientProvider>
  )
  const view = render(ui(token))
  return { ...view, goTo: (next: string) => view.rerender(ui(next)) }
}

describe("ApplicationFormContainer", () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    submitApplication.mockReset()
    navigate.mockReset()
  })

  it("keeps the drafts of two application links apart when the page changes without unmounting", async () => {
    window.sessionStorage.setItem(
      keyOf("b"),
      JSON.stringify({
        email: "b@example.com",
        participants: [{ firstName: "Bára", lastName: "", birthDate: "", termIds: [] }],
      }),
    )
    const { goTo } = renderContainer("a")
    await userEvent.type(screen.getByLabelText("Contact e-mail *"), "a@example.com")
    await userEvent.type(screen.getByLabelText("First name *"), "Adam")

    goTo("b")

    // The second link shows its own draft, not what was typed for the first.
    expect(screen.getByLabelText("Contact e-mail *")).toHaveValue("b@example.com")
    expect(screen.getByLabelText("First name *")).toHaveValue("Bára")
    const savedA = JSON.parse(window.sessionStorage.getItem(keyOf("a")) ?? "{}") as {
      email: string
    }
    const savedB = JSON.parse(window.sessionStorage.getItem(keyOf("b")) ?? "{}") as {
      email: string
    }
    expect(savedA.email).toBe("a@example.com")
    expect(savedB.email).toBe("b@example.com")

    // And back again: the first draft is still there.
    goTo("a")
    expect(screen.getByLabelText("Contact e-mail *")).toHaveValue("a@example.com")
    expect(screen.getByLabelText("First name *")).toHaveValue("Adam")
  })

  it("removes the saved draft right after the submission succeeded, before moving on", async () => {
    let draftWhenNavigating: string | null | undefined
    navigate.mockImplementation(() => {
      draftWhenNavigating = window.sessionStorage.getItem(keyOf("a"))
      view.unmount()
      return Promise.resolve()
    })
    submitApplication.mockResolvedValue({ accessToken: "secret" })
    const view = renderContainer("a")

    const card = within(
      screen
        .getByRole("heading", { name: /^Participant 1/ })
        .closest<HTMLElement>("[data-slot=card]")!,
    )
    await userEvent.type(card.getByLabelText("First name *"), "Anna")
    await userEvent.type(card.getByLabelText("Last name *"), "Nováková")
    await userEvent.type(card.getByLabelText("Date of birth *"), "17/05/2010")
    await userEvent.click(card.getByRole("combobox", { name: "Gender *" }))
    await userEvent.click(await screen.findByRole("option", { name: "Woman" }))
    await userEvent.click(card.getByRole("checkbox", { name: /4–10 Jul/ }))
    await userEvent.type(screen.getByLabelText("Contact e-mail *"), "rodic@example.com")
    await userEvent.click(screen.getByRole("checkbox", { name: /I agree to the processing/ }))
    expect(window.sessionStorage.getItem(keyOf("a"))).not.toBeNull()

    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
    await userEvent.click(screen.getByRole("button", { name: "Submit application" }))

    await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1))
    expect(submitApplication).toHaveBeenCalledTimes(1)
    // Already gone at the moment of navigating, not only after a later re-render.
    expect(draftWhenNavigating).toBeNull()
    expect(window.sessionStorage.getItem(keyOf("a"))).toBeNull()
  })

  it("keeps the draft when the submission fails", async () => {
    submitApplication.mockRejectedValue(new Error("boom"))
    const savedDraft = JSON.stringify({
      email: "rodic@example.com",
      participants: [
        {
          firstName: "Anna",
          lastName: "Nováková",
          birthDate: "2010-05-17",
          gender: "FEMALE",
          individualAccommodation: false,
          accommodationRequest: "",
          termIds: ["t1"],
        },
      ],
    })
    window.sessionStorage.setItem(keyOf("a"), savedDraft)
    renderContainer("a")
    await userEvent.click(screen.getByRole("checkbox", { name: /I agree to the processing/ }))
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
    await userEvent.click(screen.getByRole("button", { name: "Submit application" }))

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("boom"))
    expect(submitApplication).toHaveBeenCalledTimes(1)
    expect(window.sessionStorage.getItem(keyOf("a"))).toBe(savedDraft)
    expect(navigate).not.toHaveBeenCalled()
  })

  it.each([true, false])(
    "preserves the form and allows retry after a pause response (loaded as paused: %s)",
    async (isRegistrationPaused) => {
      const paused = api.extend({
        fetch: vi
          .fn()
          .mockResolvedValue(
            Response.json(
              { code: "REGISTRATION_PAUSED", message: "Internal reason" },
              { status: 409 },
            ),
          ),
      })
      submitApplication
        .mockImplementationOnce(() => paused.post("public/events/a/applications").json())
        .mockResolvedValueOnce({ accessToken: "resumed" })
      const savedDraft = JSON.stringify({
        email: "rodic@example.com",
        participants: [
          {
            firstName: "Anna",
            lastName: "Nováková",
            birthDate: "2010-05-17",
            gender: "FEMALE",
            individualAccommodation: false,
            accommodationRequest: "",
            termIds: ["t1"],
          },
        ],
      })
      window.sessionStorage.setItem(keyOf("a"), savedDraft)
      renderContainer("a", { ...event, registrationPaused: isRegistrationPaused })
      if (isRegistrationPaused) {
        expect(screen.getByRole("alert")).toHaveTextContent("Registration is paused")
      } else {
        expect(screen.queryByRole("alert")).not.toBeInTheDocument()
      }
      expect(screen.getByLabelText("Contact e-mail *")).toBeEnabled()
      await userEvent.click(screen.getByRole("checkbox", { name: /I agree to the processing/ }))
      await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
      expect(screen.queryByRole("alert")).not.toBeInTheDocument()
      await userEvent.click(screen.getByRole("button", { name: "Submit application" }))

      const alert = await screen.findByRole("alert")
      expect(alert).toHaveTextContent("Registration has been paused.")
      expect(alert).toHaveTextContent("Try submitting your application later.")
      expect(alert).not.toHaveTextContent("Internal reason")
      expect(alert).toHaveClass("bg-status-error-bg")
      expect(screen.getByText("rodic@example.com")).toBeVisible()
      expect(screen.getByRole("heading", { name: "Anna Nováková" })).toBeVisible()
      expect(window.sessionStorage.getItem(keyOf("a"))).toBe(savedDraft)
      expect(navigate).not.toHaveBeenCalled()

      await userEvent.click(screen.getByRole("button", { name: "Submit application" }))
      await waitFor(() => expect(navigate).toHaveBeenCalledOnce())
      expect(submitApplication.mock.calls[0]).toEqual(submitApplication.mock.calls[1])
    },
  )

  it("shows the rate limit as a warning with an icon", async () => {
    const limited = api.extend({
      fetch: vi
        .fn()
        .mockResolvedValue(Response.json({ code: "TOO_MANY_REQUESTS" }, { status: 429 })),
    })
    submitApplication.mockImplementation(() => limited.post("public/events/a/applications").json())
    window.sessionStorage.setItem(
      keyOf("a"),
      JSON.stringify({
        email: "rodic@example.com",
        participants: [
          {
            firstName: "Anna",
            lastName: "Nováková",
            birthDate: "2010-05-17",
            gender: "FEMALE",
            individualAccommodation: false,
            accommodationRequest: "",
            termIds: ["t1"],
          },
        ],
      }),
    )
    renderContainer("a")
    await userEvent.click(screen.getByRole("checkbox", { name: /I agree to the processing/ }))
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
    await userEvent.click(screen.getByRole("button", { name: "Submit application" }))

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("Too many attempts")
    expect(alert).toHaveClass("bg-status-warning-bg")
    expect(alert.querySelector("svg")).not.toBeNull()
  })

  it("marks the rejected term of the second participant and submits the corrected group once", async () => {
    const person = {
      firstName: "Jana",
      lastName: "Nováková",
      birthDate: "2012-03-01",
      gender: "FEMALE",
      individualAccommodation: false,
      accommodationRequest: "",
    }
    const draft = {
      email: "rodic@example.com",
      participants: [
        { ...person, termIds: ["t2"] },
        { ...person, termIds: ["t1", "t2"] },
      ],
    }
    window.sessionStorage.setItem(keyOf("a"), JSON.stringify(draft))
    const apiConflict = api.extend({
      fetch: vi.fn().mockResolvedValue(
        Response.json(
          {
            code: "APPLICATION_DUPLICATE",
            params: {
              participant: "Jana Nováková",
              participantIndex: "1",
              term: "Week 2",
              termId: "t2",
            },
          },
          { status: 409 },
        ),
      ),
    })
    submitApplication
      .mockImplementationOnce(() => apiConflict.post("public/events/a/applications").json())
      .mockResolvedValueOnce({ accessToken: "corrected" })
    renderContainer("a")
    await userEvent.click(screen.getByRole("checkbox", { name: /I agree to the processing/ }))
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
    await userEvent.click(screen.getByRole("button", { name: "Submit application" }))

    const duplicates = await screen.findAllByRole("checkbox", { name: /Week 2/ })
    expect(duplicates).toHaveLength(2)
    expect(duplicates[0]).not.toBeInvalid()
    expect(duplicates[1]).toHaveFocus()
    expect(duplicates[1]).toBeInvalid()
    expect(duplicates[1]).toHaveAccessibleDescription(
      "This participant is already registered for Week 2.",
    )
    expect(screen.getAllByRole("checkbox", { name: /Week 1/ })[1]).not.toBeInvalid()

    await userEvent.click(duplicates[1]!)
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
    await userEvent.click(screen.getByRole("button", { name: "Submit application" }))
    await waitFor(() => expect(navigate).toHaveBeenCalledOnce())
    expect(submitApplication).toHaveBeenCalledTimes(2)
    expect(submitApplication.mock.lastCall).toEqual([
      "a",
      {
        email: draft.email,
        consent: true,
        participants: [
          { ...person, termIds: ["t2"] },
          { ...person, termIds: ["t1"] },
        ],
      },
    ])
  })

  it("opens an empty form on a link without a draft and preserves the previous link's entries", async () => {
    const { goTo } = renderContainer("a")
    await userEvent.type(screen.getByLabelText("Contact e-mail *"), "a@example.com")
    await userEvent.type(screen.getByLabelText("First name *"), "Adam")
    const savedA = window.sessionStorage.getItem(keyOf("a"))

    goTo("b")

    expect(screen.getByLabelText("Contact e-mail *")).toHaveValue("")
    expect(screen.getByLabelText("First name *")).toHaveValue("")
    expect(window.sessionStorage.getItem(keyOf("b"))).toBeNull()
    expect(window.sessionStorage.getItem(keyOf("a"))).toBe(savedA)
  })
})
