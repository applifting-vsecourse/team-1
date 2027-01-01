import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { PublicEvent } from "@/features/application-form/api/publicEvent"
import { ApplicationForm } from "@/features/application-form/components/ApplicationForm/ApplicationForm"
import type { ApplicationFormValues } from "@/features/application-form/lib/application-form-schema"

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
const scrollIntoView = vi.fn()
Element.prototype.scrollIntoView = scrollIntoView

const submitSpy = () => vi.fn<(values: ApplicationFormValues) => void | Promise<void>>()

const participantCard = (number: number) => {
  const heading = screen.getByRole("heading", { name: new RegExp(`^Participant ${number}`) })
  const card = heading.closest<HTMLElement>("[data-slot=card]")
  if (!card) throw new Error(`No card around participant ${number}`)
  return card
}

const priceCard = () => screen.getByRole("region", { name: "Price of selected terms" })

const totalPrice = () =>
  within(priceCard()).getByText("Total").nextElementSibling?.textContent?.replace(/\s/g, " ")

async function fillParticipant(
  number: number,
  data: { first: string; last: string; birth: string; gender: "Woman" | "Man"; term: RegExp },
) {
  const card = within(participantCard(number))
  fireEvent.change(card.getByLabelText("First name *"), { target: { value: data.first } })
  fireEvent.change(card.getByLabelText("Last name *"), { target: { value: data.last } })
  fireEvent.change(card.getByLabelText("Date of birth *"), { target: { value: data.birth } })
  await userEvent.click(card.getByRole("combobox", { name: "Gender *" }))
  await userEvent.click(await screen.findByRole("option", { name: data.gender }))
  await userEvent.click(card.getByRole("checkbox", { name: data.term }))
}

const anna = {
  first: "Anna",
  last: "Nováková",
  birth: "17/05/2010",
  gender: "Woman",
  term: /11–17 Jul/,
} as const

describe("ApplicationForm", () => {
  it("submits each participant's pronouns independently and leaves a blank value optional", async () => {
    const user = userEvent.setup()
    const onSubmit = submitSpy()
    render(
      <ApplicationForm
        event={event}
        onSubmit={onSubmit}
      />,
    )
    await user.click(screen.getByRole("button", { name: "Add another participant" }))
    await fillParticipant(1, anna)
    await fillParticipant(2, { ...anna, first: "Adam", last: "Novák", gender: "Man" })
    const first = within(participantCard(1)).getByRole("textbox", { name: "Pronouns" })
    const second = within(participantCard(2)).getByRole("textbox", { name: "Pronouns" })
    expect(first).toHaveAttribute("placeholder", "E.g. she/her")
    expect(second).toHaveValue("")
    await user.type(first, "  she/her  ")
    fireEvent.change(screen.getByLabelText("Contact e-mail *"), {
      target: { value: "anna@example.com" },
    })
    await user.click(screen.getByRole("checkbox", { name: /agree to the processing/ }))
    await user.click(screen.getByRole("button", { name: "Continue to review" }))
    expect(screen.getAllByText("Pronouns")).toHaveLength(1)
    expect(screen.getByText("she/her")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Submit application" }))
    const participants = onSubmit.mock.lastCall?.[0].participants
    expect(participants?.[0]?.pronouns).toBe("she/her")
    expect(participants?.[1]?.pronouns).toBeUndefined()
  })

  it("links the policy inside the consent, without ticking it or changing its name", async () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )
    const consent = screen.getByRole("checkbox", {
      name: "I agree to the processing of personal data for the purpose of the application. *",
    })
    const link = screen.getByRole("link", { name: "processing of personal data" })
    expect(link).toHaveAttribute("href", "/privacy-policy")
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAccessibleDescription("opens in a new tab")

    // Not userEvent: it forwards a click on a link inside a label to the control, browsers don't.
    fireEvent.click(link)
    expect(consent).not.toBeChecked()
    await userEvent.click(screen.getByText(/for the purpose of the application/))
    expect(consent).toBeChecked()
    expect(screen.getAllByRole("link")).toEqual([link])
  })

  it("supports typing a date and links the error when the date is out of range", async () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )

    const birthDate = screen.getByLabelText("Date of birth *")
    expect(birthDate).toHaveAttribute("type", "text")
    expect(birthDate).toHaveAttribute("placeholder", "DD/MM/YYYY")

    fireEvent.change(birthDate, { target: { value: "31/12/1899" } })
    await act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Continue to review" }))
      return Promise.resolve()
    })

    expect(screen.getByText("Enter a valid date of birth.")).toBeInTheDocument()
    expect(birthDate).toHaveAccessibleDescription("Enter a valid date of birth.")
    expect(birthDate).toHaveValue("31/12/1899")
  })

  it("keeps a date that is not a day in the field and asks for the format", async () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )

    const birthDate = screen.getByLabelText("Date of birth *")
    await userEvent.type(birthDate, "31/02/2010")
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))

    expect(
      await screen.findByText("Enter the date as DD/MM/YYYY, e.g. 04/05/2011."),
    ).toBeInTheDocument()
    expect(birthDate).toHaveValue("31/02/2010")
    expect(birthDate).toBeInvalid()
  })

  it("offers the terms as dates and prices, as in the design", () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )

    expect(screen.getByText("Choose at least one term *")).toBeInTheDocument()
    expect(
      screen.getByRole("checkbox", { name: /^4–10 Jul 2027\s?·\s?Week 1\s?·\s?CZK\s4,500$/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("checkbox", { name: /^11–17 Jul 2027\s?·\s?Week 2\s?·\s?CZK\s4,900$/ }),
    ).toBeInTheDocument()
  })

  it("explains why the gender is asked in a popover that opens by keyboard and links to the individual accommodation (#528)", async () => {
    const user = userEvent.setup()
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )

    // The long text under the select is gone; the help sits behind a labelled button.
    expect(screen.queryByText(/to assign rooms and count beds/)).not.toBeInTheDocument()
    const help = screen.getByRole("button", { name: "Why do we ask about gender?" })
    help.focus()
    await user.keyboard("{Enter}")
    expect(
      await screen.findByText(/We need your gender to assign rooms and count beds/),
    ).toBeVisible()

    await user.click(
      screen.getByRole("button", {
        name: "Neither option fits? Arrange accommodation individually",
      }),
    )
    await vi.waitFor(() =>
      expect(
        screen.getByRole("checkbox", { name: "I’d like individual accommodation" }),
      ).toHaveFocus(),
    )
  })

  // System B: what the applicant owes is a white ink-edged card with the 4 px orange strip, never peach.
  it("puts the price in a white card with the orange task strip on top", () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )

    expect(priceCard()).toHaveClass(
      "bg-card",
      "border-border-strong",
      "border-t-brand-warm",
      "overflow-hidden",
    )
    expect(priceCard().className).not.toMatch(/brand-warm-subtle/)
    const strip = priceCard().querySelector('[data-slot="task-strip"]')
    expect(strip).toHaveClass("absolute", "top-0", "h-0.75", "bg-brand-warm")
    expect(strip).toHaveAttribute("aria-hidden", "true")
  })

  it("shows a row per ticked term and updates the total with every change", async () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )

    expect(totalPrice()).toBe("CZK 0")
    expect(within(priceCard()).getByRole("listitem")).toHaveTextContent(
      /^No termParticipant 1CZK\s0$/,
    )
    expect(within(priceCard()).getByRole("list")).toHaveClass("gap-4")
    // The form no longer repeats that only confirmed terms are paid.
    expect(screen.queryByText(/confirmed participation will be payable/)).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole("checkbox", { name: /4–10 Jul/ }))
    await userEvent.click(screen.getByRole("checkbox", { name: /11–17 Jul/ }))
    expect(totalPrice()).toBe("CZK 9,400")
    expect(
      within(priceCard())
        .getAllByRole("listitem")
        .map((row) => row.textContent),
    ).toEqual([
      expect.stringMatching(/^4–10 Jul 2027Participant 1CZK\s4,500$/),
      expect.stringMatching(/^11–17 Jul 2027Participant 1CZK\s4,900$/),
    ])

    await userEvent.click(screen.getByRole("checkbox", { name: /11–17 Jul/ }))
    expect(totalPrice()).toBe("CZK 4,500")
    expect(within(priceCard()).getAllByRole("listitem")).toHaveLength(1)
  })

  it("adds up several participants in the total, each under their name", async () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )
    await userEvent.click(screen.getByRole("button", { name: "Add another participant" }))
    await userEvent.type(within(participantCard(1)).getByLabelText("First name *"), "Anna")
    await userEvent.type(within(participantCard(1)).getByLabelText("Last name *"), "Nováková")
    await userEvent.click(within(participantCard(1)).getByRole("checkbox", { name: /4–10 Jul/ }))
    await userEvent.click(within(participantCard(2)).getByRole("checkbox", { name: /11–17 Jul/ }))

    expect(totalPrice()).toBe("CZK 9,400")
    const rows = within(priceCard()).getAllByRole("listitem")
    expect(rows[0]).toHaveTextContent(/^4–10 Jul 2027Anna NovákováCZK\s4,500$/)
    expect(rows[1]).toHaveTextContent(/^11–17 Jul 2027Participant 2CZK\s4,900$/)
  })

  it("shows the designed message at every empty required field and does not submit", async () => {
    const onSubmit = submitSpy()
    render(
      <ApplicationForm
        event={event}
        onSubmit={onSubmit}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))

    expect(await screen.findByText("Enter the first name.")).toBeInTheDocument()
    expect(screen.getByText("Enter the last name.")).toBeInTheDocument()
    expect(screen.getByText("Enter a valid date of birth.")).toBeInTheDocument()
    expect(screen.getByText("Choose Woman or Man.")).toBeInTheDocument()
    expect(screen.getByText("Choose at least one term.")).toBeInTheDocument()
    expect(screen.getByText("Enter a valid e-mail.")).toBeInTheDocument()
    expect(screen.getByText("Confirm your consent before submitting.")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("sums up the errors above the participants and goes to the first one", async () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))

    expect(await screen.findByText("Correct 7 errors in the form")).toBeInTheDocument()
    const first = within(participantCard(1)).getByLabelText("First name *")
    await userEvent.type(screen.getByLabelText("Contact e-mail *"), "anna@example.com")
    expect(await screen.findByText("Correct 6 errors in the form")).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Go to the first error" }))
    expect(first).toHaveFocus()
  })

  describe("moving to the first invalid field", () => {
    it("focuses the first field and scrolls its item into view", async () => {
      render(
        <ApplicationForm
          event={event}
          onSubmit={submitSpy()}
        />,
      )
      scrollIntoView.mockClear()

      await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))

      await screen.findByText("Enter the first name.")
      const first = within(participantCard(1)).getByLabelText("First name *")
      expect(first).toHaveFocus()
      expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: "nearest" }))
    })

    it("focuses the gender select when it is the first thing missing, with its error linked", async () => {
      render(
        <ApplicationForm
          event={event}
          onSubmit={submitSpy()}
        />,
      )
      const card = within(participantCard(1))
      await userEvent.type(card.getByLabelText("First name *"), "Jana")
      await userEvent.type(card.getByLabelText("Last name *"), "Nováková")
      await userEvent.type(card.getByLabelText("Date of birth *"), "2012-05-01")

      await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))

      const gender = await card.findByRole("combobox", { name: "Gender *" })
      await screen.findByText("Choose Woman or Man.")
      expect(gender).toHaveFocus()
      expect(gender).toHaveAttribute("aria-invalid", "true")
      expect(gender.getAttribute("aria-describedby")).toContain(
        screen.getByText("Choose Woman or Man.").id,
      )
    })

    it("focuses the first term when no term is chosen", async () => {
      render(
        <ApplicationForm
          event={event}
          onSubmit={submitSpy()}
        />,
      )
      const card = within(participantCard(1))
      await userEvent.type(card.getByLabelText("First name *"), "Jana")
      await userEvent.type(card.getByLabelText("Last name *"), "Nováková")
      await userEvent.type(card.getByLabelText("Date of birth *"), "2012-05-01")
      await userEvent.click(card.getByRole("combobox", { name: "Gender *" }))
      await userEvent.click(await screen.findByRole("option", { name: "Woman" }))

      await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))

      await screen.findByText("Choose at least one term.")
      const firstTerm = card.getAllByRole("checkbox")[0]!
      expect(firstTerm).toHaveFocus()
      expect(firstTerm.getAttribute("aria-describedby")).toContain(
        screen.getByText("Choose at least one term.").id,
      )
    })
  })

  it("submits a complete application with the shared contact data", async () => {
    const onSubmit = submitSpy()
    render(
      <ApplicationForm
        event={event}
        onSubmit={onSubmit}
      />,
    )

    await fillParticipant(1, anna)
    await userEvent.type(screen.getByLabelText("Contact e-mail *"), "anna@example.com")
    await userEvent.click(screen.getByRole("checkbox", { name: /agree to the processing/ }))
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole("heading", { name: "Review your application" })).toHaveFocus()
    expect(screen.getByText("anna@example.com")).toBeVisible()
    await userEvent.click(screen.getByRole("button", { name: "Edit contact" }))
    expect(screen.getByLabelText("Contact e-mail *")).toHaveFocus()
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
    await userEvent.click(screen.getByRole("button", { name: "Back to editing" }))
    expect(screen.getByLabelText("Contact e-mail *")).toHaveValue("anna@example.com")
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
    await userEvent.click(screen.getByRole("button", { name: "Submit application" }))

    expect(onSubmit.mock.lastCall?.[0]).toEqual({
      email: "anna@example.com",
      consent: true,
      participants: [
        {
          firstName: "Anna",
          lastName: "Nováková",
          birthDate: "2010-05-17",
          gender: "FEMALE",
          individualAccommodation: false,
          accommodationRequest: "",
          termIds: ["t2"],
        },
      ],
    })
  })

  describe("individual accommodation (US-38)", () => {
    const note = () => screen.queryByLabelText("Note for the organizer")

    it("asks for a note only after the box is ticked, with one hint saying who sees it", async () => {
      render(
        <ApplicationForm
          event={event}
          onSubmit={submitSpy()}
        />,
      )
      const card = within(participantCard(1))
      expect(
        card.getByText(
          "If room assignment by gender doesn’t suit you. Only the organizers will see it.",
        ),
      ).toBeInTheDocument()
      // One hint: the roommate wish is not explained here any more.
      expect(card.queryByText(/Roommate wishes/)).not.toBeInTheDocument()
      expect(note()).not.toBeInTheDocument()

      await userEvent.click(
        card.getByRole("checkbox", { name: "I’d like individual accommodation" }),
      )
      expect(note()).toBeInTheDocument()
      // The gender stays required next to it.
      expect(card.getByRole("combobox", { name: "Gender *" })).toBeVisible()
    })

    it("sits below the terms and shows how much of the 2,000 characters is used", async () => {
      render(
        <ApplicationForm
          event={event}
          onSubmit={submitSpy()}
        />,
      )
      const card = within(participantCard(1))
      const terms = card.getByRole("group", { name: /Choose at least one term/ })
      const box = card.getByRole("checkbox", {
        name: "I’d like individual accommodation",
      })
      expect(terms.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

      await userEvent.click(box)
      expect(card.getByText("0 / 2,000")).toBeInTheDocument()
      await userEvent.type(note()!, "Ground floor")
      expect(card.getByText("12 / 2,000")).toBeInTheDocument()
    })

    it("submits the request with its note", async () => {
      const onSubmit = submitSpy()
      render(
        <ApplicationForm
          event={event}
          onSubmit={onSubmit}
        />,
      )
      await fillParticipant(1, anna)
      await userEvent.click(
        screen.getByRole("checkbox", { name: "I’d like individual accommodation" }),
      )
      await userEvent.type(note()!, "Ground floor, please.")
      await userEvent.type(screen.getByLabelText("Contact e-mail *"), "anna@example.com")
      await userEvent.click(screen.getByRole("checkbox", { name: /agree to the processing/ }))
      await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
      await userEvent.click(screen.getByRole("button", { name: "Submit application" }))

      expect(onSubmit.mock.lastCall?.[0].participants[0]).toMatchObject({
        individualAccommodation: true,
        accommodationRequest: "Ground floor, please.",
      })
    })

    it("does not submit a note over 2,000 characters and shows the error under the field", async () => {
      const onSubmit = submitSpy()
      render(
        <ApplicationForm
          event={event}
          onSubmit={onSubmit}
        />,
      )
      await fillParticipant(1, anna)
      await userEvent.click(
        screen.getByRole("checkbox", { name: "I’d like individual accommodation" }),
      )
      fireEvent.change(note()!, { target: { value: "x".repeat(2001) } })
      await userEvent.type(screen.getByLabelText("Contact e-mail *"), "anna@example.com")
      await userEvent.click(screen.getByRole("checkbox", { name: /agree to the processing/ }))
      await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))

      expect(
        await screen.findByText("The note can have at most 2,000 characters."),
      ).toBeInTheDocument()
      expect(onSubmit).not.toHaveBeenCalled()
    })
  })

  it("names the participant in the card title as soon as there is a name", async () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )

    expect(screen.getByRole("heading", { name: "Participant 1" })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText("First name *"), "Anna")
    await userEvent.type(screen.getByLabelText("Last name *"), "Nováková")
    expect(
      screen.getByRole("heading", { name: "Participant 1 · Anna Nováková" }),
    ).toBeInTheDocument()
  })

  it("restores a participant and submits both term selections", { timeout: 20_000 }, async () => {
    const onSubmit = submitSpy()
    render(
      <ApplicationForm
        event={event}
        onSubmit={onSubmit}
      />,
    )

    expect(screen.queryByRole("button", { name: /Remove participant/ })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Add another participant" }))
    expect(screen.getByRole("button", { name: "Remove participant 1" })).toBeVisible()

    await fillParticipant(1, { ...anna, term: /4–10 Jul/ })
    await fillParticipant(2, {
      first: "Matěj",
      last: "Novák",
      birth: "2012-01-02",
      gender: "Man",
      term: /11–17 Jul/,
    })
    await userEvent.type(screen.getByLabelText("Contact e-mail *"), "anna@example.com")
    await userEvent.click(screen.getByRole("checkbox", { name: /agree to the processing/ }))
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
    await userEvent.click(screen.getByRole("button", { name: "Submit application" }))

    const termsPerParticipant = onSubmit.mock.lastCall?.[0].participants.map(
      (participant) => participant.termIds,
    )
    expect(termsPerParticipant).toEqual([["t1"], ["t2"]])

    await userEvent.click(screen.getAllByRole("button", { name: "Edit details" })[0]!)
    await userEvent.click(screen.getByRole("button", { name: "Remove participant 1" }))
    expect(screen.getByRole("heading", { name: /Participant 1 · Matěj/ })).toBeVisible()
    await userEvent.click(screen.getByRole("button", { name: "Undo removal" }))
    expect(screen.getByRole("heading", { name: /Participant 1 · Anna/ })).toBeVisible()
    await userEvent.click(screen.getByRole("button", { name: "Remove participant 2" }))
    expect(screen.queryByRole("heading", { name: /^Participant 2/ })).not.toBeInTheDocument()
  })

  it("rejects a date of birth in the future", async () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )

    await userEvent.type(screen.getByLabelText("Date of birth *"), "2999-01-01")
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))

    expect(await screen.findByText("Enter a valid date of birth.")).toBeInTheDocument()
  })

  it("disables the button while submitting, so a second click creates no second application", async () => {
    let finish: (() => void) | undefined
    const onSubmit = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    render(
      <ApplicationForm
        event={event}
        onSubmit={onSubmit}
      />,
    )

    await fillParticipant(1, anna)
    await userEvent.type(screen.getByLabelText("Contact e-mail *"), "anna@example.com")
    await userEvent.click(screen.getByRole("checkbox", { name: /agree to the processing/ }))
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
    await userEvent.click(screen.getByRole("button", { name: "Submit application" }))

    const button = await screen.findByRole("button", { name: "Submitting…" })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute("aria-busy", "true")
    expect(button.querySelector(".submit-mark")).toBeVisible()
    // The pending button says it all; no extra line next to it.
    expect(screen.queryByText(/Please wait/)).not.toBeInTheDocument()
    await userEvent.click(button)
    expect(onSubmit).toHaveBeenCalledOnce()

    finish?.()
    const ready = await screen.findByRole("button", { name: "Submit application" })
    expect(ready).toBeEnabled()
    expect(ready.querySelector(".submit-mark")).toBeNull()
  })

  it("puts the back control above the review heading and only the total next to the submit button", async () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
      />,
    )
    await fillParticipant(1, anna)
    await userEvent.type(screen.getByLabelText("Contact e-mail *"), "anna@example.com")
    await userEvent.click(screen.getByRole("checkbox", { name: /agree to the processing/ }))
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))

    const heading = screen.getByRole("heading", { level: 1, name: "Review your application" })
    // A denser column on review (Figma 18923:4544); the form step keeps gap-6.
    expect(heading.parentElement).toHaveClass("gap-4")
    expect(heading.parentElement).not.toHaveClass("gap-6")
    const back = screen.getByRole("button", { name: "Back to editing" })
    expect(back.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText("You agree to the processing of personal data.")).toBeVisible()
    expect(within(priceCard()).queryByRole("heading")).not.toBeInTheDocument()
    expect(within(priceCard()).queryByRole("listitem")).not.toBeInTheDocument()
    expect(totalPrice()).toBe("CZK 4,900")
    expect(within(priceCard()).getByRole("button", { name: "Submit application" })).toBeVisible()
  })

  describe("below lg, the price bar at the bottom", () => {
    beforeEach(() => {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        value: () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
      })
    })
    afterEach(() => {
      Reflect.deleteProperty(window, "matchMedia")
    })

    it("keeps the total next to the step's action and opens the rows upwards", async () => {
      render(
        <ApplicationForm
          event={event}
          onSubmit={submitSpy()}
        />,
      )
      const bar = screen.getByRole("region", { name: "Price of selected terms" })
      const toggle = within(bar).getByRole("button", { name: /^Total/ })
      expect(toggle).toHaveAttribute("aria-expanded", "false")
      expect(toggle).toHaveTextContent(/CZK\s0/)
      expect(within(bar).queryByRole("listitem")).not.toBeInTheDocument()
      // One action only: the bar replaces the side panel.
      expect(screen.getAllByRole("button", { name: "Continue to review" })).toHaveLength(1)
      expect(within(bar).getByRole("button", { name: "Continue to review" })).toHaveAttribute(
        "type",
        "submit",
      )

      await userEvent.click(screen.getByRole("checkbox", { name: /4–10 Jul/ }))
      expect(toggle).toHaveTextContent(/CZK\s4,500/)

      await userEvent.click(toggle)
      expect(toggle).toHaveAttribute("aria-expanded", "true")
      expect(within(bar).getByRole("listitem")).toHaveTextContent(
        /^4–10 Jul 2027Participant 1CZK\s4,500$/,
      )
      await userEvent.click(toggle)
      expect(within(bar).queryByRole("listitem")).not.toBeInTheDocument()
    })

    it("reads the total and the action before the rows it opens, and shows the rows on top", async () => {
      render(
        <ApplicationForm
          event={event}
          onSubmit={submitSpy()}
        />,
      )
      const bar = screen.getByRole("region", { name: "Price of selected terms" })
      const toggle = within(bar).getByRole("button", { name: /^Total/ })
      await userEvent.click(toggle)

      const list = within(bar).getByRole("list")
      const action = within(bar).getByRole("button", { name: "Continue to review" })
      expect(toggle.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(action.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(toggle).toHaveAttribute("aria-controls", list.id)
      // Visually reversed: the rows sit above the total and scroll when they don't fit the screen.
      expect(bar).toHaveClass("flex-col-reverse")
      // Closer rows in the bar (Figma 27443:16726); the desktop panel keeps gap-4.
      expect(list).toHaveClass("gap-2")
      expect(list.parentElement).toHaveClass("overflow-y-auto", "min-h-0")
    })

    it("publishes its height for the page padding while it is shown", () => {
      const { unmount } = render(
        <ApplicationForm
          event={event}
          onSubmit={submitSpy()}
        />,
      )
      expect(document.documentElement.style.getPropertyValue("--price-bar-height")).toMatch(/px$/)

      unmount()
      expect(document.documentElement.style.getPropertyValue("--price-bar-height")).toBe("")
    })

    it("pads the page and the focus scroll by the measured bar (WCAG 2.4.11)", () => {
      const css = readFileSync(resolve(process.cwd(), "src/styles/global.css"), "utf8")

      expect(css).toMatch(
        /html:has\(\[data-price-bar\]\) \{\s*scroll-padding-bottom: calc\(\s*var\(--price-bar-height/,
      )
      expect(css).toMatch(
        /body:has\(\[data-price-bar\]\) \{\s*padding-bottom: var\(--price-bar-height/,
      )
    })

    it("sends the application from the bar on the review step", async () => {
      const onSubmit = submitSpy()
      render(
        <ApplicationForm
          event={event}
          onSubmit={onSubmit}
        />,
      )
      await fillParticipant(1, anna)
      await userEvent.type(screen.getByLabelText("Contact e-mail *"), "anna@example.com")
      await userEvent.click(screen.getByRole("checkbox", { name: /agree to the processing/ }))
      const bar = screen.getByRole("region", { name: "Price of selected terms" })
      await userEvent.click(within(bar).getByRole("button", { name: "Continue to review" }))
      await userEvent.click(within(bar).getByRole("button", { name: "Submit application" }))

      expect(onSubmit).toHaveBeenCalledOnce()
    })
  })

  it("focuses the server message when a duplicate response identifies no submitted field", async () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={vi.fn().mockResolvedValue({ duplicate: null })}
        errorMessage="Anna is already registered for Week 2."
      />,
    )

    await fillParticipant(1, anna)
    await userEvent.type(screen.getByLabelText("Contact e-mail *"), "anna@example.com")
    await userEvent.click(screen.getByRole("checkbox", { name: /agree to the processing/ }))
    await userEvent.click(screen.getByRole("button", { name: "Continue to review" }))
    await userEvent.click(screen.getByRole("button", { name: "Submit application" }))

    await waitFor(() => expect(screen.getByRole("alert")).toHaveFocus())
    expect(screen.getByRole("checkbox", { name: /Week 2/ })).not.toBeInvalid()
  })

  it("shows why a submission failed", () => {
    render(
      <ApplicationForm
        event={event}
        onSubmit={submitSpy()}
        errorMessage="Something went wrong on the server. Please try again."
      />,
    )

    expect(
      screen.getByText("Something went wrong on the server. Please try again."),
    ).toBeInTheDocument()
  })
})
