import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { EventOccupancy } from "@/features/event-overview/api/occupancy"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { ManualApplicationPage } from "@/features/event-overview/components/ManualApplicationPage"

const { get, post, loadSavedTerms } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  loadSavedTerms: vi.fn<() => Promise<TermStatusDetail[]>>(),
}))
vi.mock("@/lib/api-client", () => ({ api: { get, post } }))

Element.prototype.hasPointerCapture = () => false
Element.prototype.scrollIntoView = vi.fn()
globalThis.ResizeObserver = class {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}

const term = {
  id: "t1",
  name: "First",
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  priceCzk: 4900,
}
const savedTerm: TermStatusDetail = {
  termId: term.id,
  name: term.name,
  startsOn: term.startsOn,
  endsOn: term.endsOn,
  status: "WAITLISTED",
  priceCzk: term.priceCzk,
  owedCzk: 0,
  capacity: 50,
  occupied: 48,
  debtCzk: 0,
  confirmationExceedsCapacity: false,
  confirmationNextOccupied: 49,
  confirmationCapacity: 25,
  confirmationOccupied: 24,
  confirmationDueCzk: 4900,
  allowedStatuses: [],
  history: [],
  substituteRecords: [],
  waitlistPosition: null,
}

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  status = "Waitlisted",
  phone = "+420 777 123 456",
) {
  await user.type(await screen.findByLabelText("First name *"), "Eva")
  await user.type(screen.getByLabelText("Last name *"), "Novak")
  fireEvent.change(screen.getByLabelText("Date of birth *"), {
    target: { value: "15/05/2000" },
  })
  await user.click(screen.getByRole("combobox", { name: "Gender for room assignment *" }))
  await user.click(screen.getByRole("option", { name: "Female" }))
  if (phone) await user.type(screen.getByLabelText("Phone"), phone)
  await user.type(screen.getByLabelText("Contact e-mail *"), "eva@example.com")
  await user.click(screen.getByRole("combobox", { name: /First/ }))
  await user.click(screen.getByRole("option", { name: status }))
}

function setup(terms = [term]) {
  const root = createRootRoute({
    component: () => (
      <ManualApplicationPage
        eventId="e1"
        eventName="Camp"
        terms={terms}
        organizerName="Organizer"
      />
    ),
  })
  const route = createRoute({ getParentRoute: () => root, path: "/" })
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  loadSavedTerms.mockResolvedValue([savedTerm])
  get.mockImplementation((path: string) => ({
    json: () =>
      path === "organizer/applications/a1/terms"
        ? loadSavedTerms()
        : Promise.resolve({
            eventId: "e1",
            terms: [
              {
                ...term,
                roomMode: "SHARED",
                roomCount: 1,
                capacity: 1,
                confirmed: 1,
                free: 0,
                waitlisted: 0,
                byGender: null,
              },
            ],
          }),
  }))
  post.mockReturnValue({
    json: () => Promise.resolve({ applicationId: "a1", number: 1 }),
  })
})

describe("ManualApplicationPage", () => {
  it("uses the whole content width instead of a narrow column (#756)", async () => {
    setup()
    const form = (await screen.findByLabelText("First name *")).closest("form")!
    for (let el: HTMLElement | null = form; el; el = el.parentElement) {
      expect(el.className).not.toContain("max-w-196")
    }
  })

  it("marks required fields with an asterisk and never writes (optional) (#701)", async () => {
    const user = userEvent.setup()
    setup()
    await screen.findByLabelText("First name *")
    await user.click(screen.getByRole("checkbox", { name: /individually/ }))
    expect(screen.getByLabelText("Note for the organizer")).toBeInTheDocument()
    expect(screen.getByLabelText("Phone")).toBeInTheDocument()
    for (const label of screen.getAllByText(/./, { selector: "label" })) {
      expect(label.textContent).not.toMatch(/optional/i)
    }
    expect(screen.getByLabelText("Contact e-mail *")).toBeInTheDocument()
    expect(screen.getByLabelText("Date of birth *")).toBeInTheDocument()
  })

  it("focuses the first invalid field and shows its message after a failed submit (#702)", async () => {
    const user = userEvent.setup()
    setup()
    await screen.findByLabelText("First name *")
    await user.click(screen.getByRole("button", { name: "Create application" }))
    const first = screen.getByLabelText("First name *")
    await waitFor(() => expect(first).toHaveFocus())
    expect(first).toHaveAttribute("aria-invalid", "true")
    expect(first).toHaveAccessibleDescription("Enter a first and last name.")
    expect(screen.getByLabelText("Last name *")).toHaveAttribute("aria-invalid", "true")
    expect(post).not.toHaveBeenCalled()
  })

  it("checks the contact e-mail as the server does (FE-5)", async () => {
    const user = userEvent.setup()
    setup()
    await fillForm(user)
    const email = screen.getByLabelText("Contact e-mail *")
    await user.clear(email)
    await user.type(email, "eva@example.c")
    await user.click(
      screen.getByRole("checkbox", { name: /Consent to the processing of personal data/ }),
    )
    await user.click(screen.getByRole("button", { name: "Create application" }))

    await waitFor(() => expect(email).toHaveFocus())
    expect(email).toHaveAccessibleDescription("Enter a valid e-mail address.")
    expect(post).not.toHaveBeenCalled()
  })

  it("summarises the selected terms and what is due (#653)", async () => {
    const user = userEvent.setup()
    setup()
    await user.type(await screen.findByLabelText("First name *"), "Eva")
    await user.type(screen.getByLabelText("Last name *"), "Novak")
    expect(screen.getByText("Eva Novak · 0 terms")).toBeInTheDocument()
    await user.click(screen.getByRole("combobox", { name: /First/ }))
    await user.click(screen.getByRole("option", { name: "Waitlisted" }))
    expect(screen.getByText("Eva Novak · 1 term")).toBeInTheDocument()
    expect(screen.getByText("A substitute does not pay anything yet.")).toBeInTheDocument()
  })

  it("requires at least one selected term and clears the error after choosing a status", async () => {
    setup()
    const user = userEvent.setup()
    await fillForm(user)
    await user.click(screen.getByRole("combobox", { name: /First/ }))
    await user.click(screen.getByRole("option", { name: "Not selected" }))
    await user.click(
      screen.getByRole("checkbox", { name: /Consent to the processing of personal data/ }),
    )
    await user.click(screen.getByRole("button", { name: "Create application" }))
    expect(screen.getByText("Choose at least one term and its status.")).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()

    await user.click(screen.getByRole("combobox", { name: /First/ }))
    await user.click(screen.getByRole("option", { name: "Waitlisted" }))
    expect(screen.queryByText("Choose at least one term and its status.")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Create application" }))
    expect(await screen.findByText("Application created")).toBeInTheDocument()
  })

  it.each([
    ["Confirmed, with a debt", "CONFIRMED"],
    ["Waitlisted", "WAITLISTED"],
  ] as const)(
    "submits only the second term as %s after deselecting the full first term",
    async (label, status) => {
      const secondTerm = { ...term, id: "t2", name: "Second", priceCzk: 5600 }
      loadSavedTerms.mockResolvedValue([{ ...savedTerm, ...secondTerm, termId: "t2", status }])
      get.mockImplementation((path: string) => ({
        json: () =>
          path === "organizer/applications/a1/terms"
            ? loadSavedTerms()
            : Promise.resolve({
                eventId: "e1",
                terms: [term, secondTerm].map((option, index) => ({
                  ...option,
                  roomMode: "SHARED",
                  roomCount: 1,
                  capacity: 1,
                  confirmed: index === 0 ? 1 : 0,
                  free: index === 0 ? 0 : 1,
                  waitlisted: 0,
                  byGender: null,
                })),
              }),
      }))
      setup([term, secondTerm])
      const user = userEvent.setup()
      await fillForm(user, "Confirmed, with a debt")
      await user.click(screen.getByRole("combobox", { name: /First/ }))
      await user.click(screen.getByRole("option", { name: "Not selected" }))
      await user.click(screen.getByRole("combobox", { name: /Second/ }))
      await user.click(screen.getByRole("option", { name: label }))
      await user.click(
        screen.getByRole("checkbox", { name: /Consent to the processing of personal data/ }),
      )
      await user.click(screen.getByRole("button", { name: "Create application" }))

      expect(await screen.findByText("Application created")).toBeInTheDocument()
      expect(post).toHaveBeenCalledTimes(1)
      expect(post).toHaveBeenCalledWith("organizer/events/e1/applications", {
        json: {
          firstName: "Eva",
          lastName: "Novak",
          birthDate: "2000-05-15",
          gender: "FEMALE",
          phone: "+420777123456",
          email: "eva@example.com",
          consent: true,
          terms: [{ termId: "t2", status }],
        },
      })
      expect(screen.getByText(/Second/)).toBeInTheDocument()
      expect(screen.queryByText(/First/)).not.toBeInTheDocument()
    },
  )

  it.each(["abc", "123 456", "+420 777 abc", "123454623123121221212121212112"])(
    "validates consent and phone digits before creating a waitlisted application: %j",
    async (invalidPhone) => {
      setup()
      const user = userEvent.setup()
      await fillForm(user, "Waitlisted", invalidPhone)

      await user.click(screen.getByRole("button", { name: "Create application" }))
      expect(screen.getByText("Confirm the applicant's consent.")).toBeInTheDocument()
      expect(post).not.toHaveBeenCalled()

      await user.click(
        screen.getByRole("checkbox", { name: /Consent to the processing of personal data/ }),
      )
      await user.click(screen.getByRole("button", { name: "Create application" }))
      expect(post).not.toHaveBeenCalled()
      expect(
        screen.getByLabelText("Phone").parentElement?.querySelector('[role="alert"]'),
      ).not.toBeNull()

      await user.clear(screen.getByLabelText("Phone"))
      await user.type(screen.getByLabelText("Phone"), " +420 (777) 123-456 ")
      await user.click(screen.getByRole("button", { name: "Create application" }))

      expect(await screen.findByText("Application created")).toBeInTheDocument()
      expect(post).toHaveBeenCalledWith("organizer/events/e1/applications", {
        json: {
          firstName: "Eva",
          lastName: "Novak",
          birthDate: "2000-05-15",
          gender: "FEMALE",
          phone: "+420777123456",
          email: "eva@example.com",
          consent: true,
          terms: [{ termId: "t1", status: "WAITLISTED" }],
        },
      })
    },
  )

  it.each(["", "   ", "( ) - ( )"])(
    "sends no phone when it is left empty (%j): the phone is optional",
    async (emptyPhone) => {
      setup()
      const user = userEvent.setup()
      await fillForm(user, "Waitlisted", emptyPhone)
      await user.click(
        screen.getByRole("checkbox", { name: /Consent to the processing of personal data/ }),
      )
      await user.click(screen.getByRole("button", { name: "Create application" }))

      expect(await screen.findByText("Application created")).toBeInTheDocument()
      expect(post).toHaveBeenCalledWith("organizer/events/e1/applications", {
        json: {
          firstName: "Eva",
          lastName: "Novak",
          birthDate: "2000-05-15",
          gender: "FEMALE",
          phone: null,
          email: "eva@example.com",
          consent: true,
          terms: [{ termId: "t1", status: "WAITLISTED" }],
        },
      })
    },
  )

  it("disables returning to waitlist during a slow save and shows the stored confirmation and price", async () => {
    let complete!: (saved: { applicationId: string; number: number }) => void
    const pending = new Promise<{ applicationId: string; number: number }>((resolve) => {
      complete = resolve
    })
    post.mockReturnValue({ json: () => pending })
    loadSavedTerms.mockResolvedValue([{ ...savedTerm, status: "CONFIRMED", priceCzk: 5100 }])
    setup()
    const user = userEvent.setup()
    await fillForm(user, "Confirmed, with a debt")
    await user.click(
      screen.getByRole("checkbox", { name: /Consent to the processing of personal data/ }),
    )
    await user.click(screen.getByRole("button", { name: "Create application" }))
    expect(screen.getByRole("heading", { name: "Confirm over capacity" })).toBeInTheDocument()
    await user.click(screen.getByRole("checkbox", { name: "I confirm exceeding capacity" }))
    await user.click(screen.getByRole("button", { name: "Create application" }))

    const returnButton = screen.getByRole("button", { name: "Choose waitlisted" })
    expect(returnButton).toBeDisabled()
    await user.click(returnButton)
    expect(screen.getByRole("heading", { name: "Confirm over capacity" })).toBeInTheDocument()
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith("organizer/events/e1/applications", {
      json: {
        firstName: "Eva",
        lastName: "Novak",
        birthDate: "2000-05-15",
        gender: "FEMALE",
        phone: "+420777123456",
        email: "eva@example.com",
        consent: true,
        terms: [{ termId: "t1", status: "CONFIRMED" }],
        confirmOverCapacity: true,
      },
    })

    await act(async () => {
      complete({ applicationId: "a1", number: 1 })
      await pending
    })
    expect(await screen.findByText("Application created")).toBeInTheDocument()
    expect(screen.getByText(/Confirmed, with a debt/)).toBeInTheDocument()
    expect(screen.getByText(/5[,\s]100/)).toBeInTheDocument()
    expect(screen.queryByText(/Nothing due/)).not.toBeInTheDocument()
  })

  it("shows the submitted participant and saved status after the draft changes during saving", async () => {
    let complete!: (saved: { applicationId: string; number: number }) => void
    const pending = new Promise<{ applicationId: string; number: number }>((resolve) => {
      complete = resolve
    })
    post.mockReturnValue({ json: () => pending })
    setup()
    const user = userEvent.setup()
    await fillForm(user)
    await user.click(
      screen.getByRole("checkbox", { name: /Consent to the processing of personal data/ }),
    )
    await user.click(screen.getByRole("button", { name: "Create application" }))
    await user.clear(screen.getByLabelText("First name *"))
    await user.type(screen.getByLabelText("First name *"), "Other")
    await user.click(screen.getByRole("combobox", { name: /First/ }))
    await user.click(screen.getByRole("option", { name: "Confirmed, with a debt" }))

    await act(async () => {
      complete({ applicationId: "a1", number: 1 })
      await pending
    })
    expect(await screen.findByText("Application created")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Eva Novak" })).toBeInTheDocument()
    expect(screen.getByText(/Waitlisted/)).toBeInTheDocument()
    expect(screen.getByText(/Nothing due/)).toBeInTheDocument()
    expect(screen.queryByText(/Confirmed, with a debt/)).not.toBeInTheDocument()
  })

  it("retries loading the saved statuses without creating another application", async () => {
    loadSavedTerms.mockRejectedValueOnce(new Error("network unavailable"))
    setup()
    const user = userEvent.setup()
    await fillForm(user)
    await user.click(
      screen.getByRole("checkbox", { name: /Consent to the processing of personal data/ }),
    )
    await user.click(screen.getByRole("button", { name: "Create application" }))
    expect(await screen.findByText("The statuses could not be loaded")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /retry|try again/i }))
    expect(await screen.findByText("Application created")).toBeInTheDocument()
    expect(post).toHaveBeenCalledTimes(1)
  })

  it("uses the submitted selection for a late capacity rejection after the draft changes", async () => {
    let reject!: (error: Error) => void
    const pending = new Promise<never>((_resolve, rejectRequest) => {
      reject = rejectRequest
    })
    let finishRefresh!: () => void
    const refresh = new Promise<void>((resolve) => {
      finishRefresh = resolve
    })
    const initialOccupancy: EventOccupancy = {
      eventId: "e1",
      terms: [
        {
          ...term,
          roomMode: "GENDERED",
          roomCount: 2,
          capacity: 5,
          confirmed: 0,
          free: 5,
          waitlisted: 0,
          byGender: {
            FEMALE: { capacity: 1, confirmed: 0, free: 1, waitlisted: 0 },
            MALE: { capacity: 4, confirmed: 0, free: 4, waitlisted: 0 },
          },
        },
      ],
    }
    post.mockReturnValueOnce({ json: () => pending })
    loadSavedTerms.mockResolvedValue([{ ...savedTerm, status: "CONFIRMED" }])
    get.mockImplementation((path: string) => ({
      json: () =>
        path === "organizer/applications/a1/terms"
          ? loadSavedTerms()
          : post.mock.calls.length === 0
            ? Promise.resolve(initialOccupancy)
            : refresh.then(() => ({
                ...initialOccupancy,
                terms: [
                  {
                    ...initialOccupancy.terms[0],
                    confirmed: 1,
                    free: 4,
                    byGender: {
                      FEMALE: { capacity: 1, confirmed: 1, free: 0, waitlisted: 0 },
                      MALE: { capacity: 4, confirmed: 0, free: 4, waitlisted: 0 },
                    },
                  },
                ],
              })),
    }))
    setup()
    const user = userEvent.setup()
    await fillForm(user, "Confirmed, with a debt")
    await user.click(
      screen.getByRole("checkbox", { name: /Consent to the processing of personal data/ }),
    )
    await user.click(screen.getByRole("button", { name: "Create application" }))
    await user.click(screen.getByRole("combobox", { name: /First/ }))
    await user.click(screen.getByRole("option", { name: "Waitlisted" }))
    await user.click(screen.getByRole("combobox", { name: "Gender for room assignment *" }))
    await user.click(screen.getByRole("option", { name: "Male" }))

    await act(async () => {
      reject(Object.assign(new Error("Capacity exceeded"), { code: "CAPACITY_EXCEEDED" }))
      await pending.catch(() => undefined)
    })
    expect(
      await screen.findByRole("heading", { name: "Confirm over capacity" }),
    ).toBeInTheDocument()
    expect(screen.getByText("First is full")).toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: "I confirm exceeding capacity" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Create application" })).toBeDisabled()
    await act(async () => {
      finishRefresh()
      await refresh
    })
    expect(await screen.findByText("Occupancy: 1/1 → 2/1")).toBeInTheDocument()
    await user.click(screen.getByRole("checkbox", { name: "I confirm exceeding capacity" }))
    await user.click(screen.getByRole("button", { name: "Create application" }))
    expect(await screen.findByText("Application created")).toBeInTheDocument()
    expect(post).toHaveBeenLastCalledWith("organizer/events/e1/applications", {
      json: {
        firstName: "Eva",
        lastName: "Novak",
        birthDate: "2000-05-15",
        gender: "FEMALE",
        phone: "+420777123456",
        email: "eva@example.com",
        consent: true,
        terms: [{ termId: "t1", status: "CONFIRMED" }],
        confirmOverCapacity: true,
      },
    })
  })

  describe("individual accommodation (#518)", () => {
    const sent = () => (post.mock.calls.at(-1)?.[1] as { json: Record<string, unknown> }).json
    const consent = () =>
      screen.getByRole("checkbox", { name: /Consent to the processing of personal data/ })

    it("shows the note only after ticking the request and sends both, trimmed", async () => {
      setup()
      const user = userEvent.setup()
      await fillForm(user)
      expect(screen.queryByLabelText("Note for the organizer")).not.toBeInTheDocument()
      // The organizer fills the form in themselves: the applicant hint of the public form is not shown.
      expect(screen.queryByText(/Only the event organizer will see this/)).not.toBeInTheDocument()

      await user.click(
        screen.getByRole("checkbox", { name: "I want to arrange the accommodation individually" }),
      )
      await user.type(screen.getByLabelText("Note for the organizer"), "  Ground floor please. ")
      await user.click(consent())
      await user.click(screen.getByRole("button", { name: "Create application" }))

      expect(await screen.findByText("Application created")).toBeInTheDocument()
      expect(sent()).toMatchObject({
        individualAccommodation: true,
        accommodationRequest: "Ground floor please.",
      })
    })

    it("sends the request without a note as null", async () => {
      setup()
      const user = userEvent.setup()
      await fillForm(user)
      await user.click(
        screen.getByRole("checkbox", { name: "I want to arrange the accommodation individually" }),
      )
      await user.click(consent())
      await user.click(screen.getByRole("button", { name: "Create application" }))

      expect(await screen.findByText("Application created")).toBeInTheDocument()
      expect(sent()).toMatchObject({
        individualAccommodation: true,
        accommodationRequest: null,
      })
    })

    it("drops the note when the request is unticked again", async () => {
      setup()
      const user = userEvent.setup()
      await fillForm(user)
      const request = screen.getByRole("checkbox", {
        name: "I want to arrange the accommodation individually",
      })
      await user.click(request)
      await user.type(screen.getByLabelText("Note for the organizer"), "Not needed")
      await user.click(request)
      expect(screen.queryByLabelText("Note for the organizer")).not.toBeInTheDocument()
      await user.click(consent())
      await user.click(screen.getByRole("button", { name: "Create application" }))

      expect(await screen.findByText("Application created")).toBeInTheDocument()
      expect(sent()).not.toHaveProperty("individualAccommodation")
      expect(sent()).not.toHaveProperty("accommodationRequest")
    })

    it("rejects a note over 2 000 characters and sends nothing", async () => {
      setup()
      const user = userEvent.setup()
      await fillForm(user)
      await user.click(
        screen.getByRole("checkbox", { name: "I want to arrange the accommodation individually" }),
      )
      fireEvent.change(screen.getByLabelText("Note for the organizer"), {
        target: { value: "x".repeat(2001) },
      })
      await user.click(consent())
      await user.click(screen.getByRole("button", { name: "Create application" }))

      expect(screen.getByText("The note can have at most 2,000 characters.")).toBeInTheDocument()
      expect(post).not.toHaveBeenCalled()
    })
  })
})
