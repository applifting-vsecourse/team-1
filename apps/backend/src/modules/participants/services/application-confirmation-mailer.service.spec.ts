import { EmailService } from "@/core/email/interfaces/email-service.interface"
import { ChangeEmailBalances } from "@/modules/participants/domain/confirmation-email"
import {
  ApplicationChange,
  SubmissionConfirmation,
  SubmittedApplication,
} from "@/modules/participants/domain/submission-confirmation"
import { ApplicationChangeEmailRepository } from "@/modules/participants/repositories/application-change-email.repository"
import { MagicLinkService } from "@/shared/auth/services/magic-link.service"
import { Config } from "@/shared/config/config.service"
import { Logger } from "@nestjs/common"
import * as React from "react"
import { prerender } from "react-dom/static"
import { ApplicationConfirmationMailer } from "./application-confirmation-mailer.service"

// @react-email/render loads its renderer with a dynamic import that jest cannot
// run without --experimental-vm-modules; the templates themselves are plain React.
jest.mock("@/core/email/render", () => ({
  // `prerender` waits for the Tailwind wrapper, which suspends on its first render.
  renderEmail: async <T extends object>(
    Component: React.ComponentType<T>,
    props: T,
  ): Promise<string> => {
    const { prelude } = await prerender(React.createElement(Component, props))
    return new Response(prelude).text()
  },
}))

const FRONTEND = "https://app.example.test"
const MAGIC_LINK = `${FRONTEND}/participant/magic-link?token=abc`

/** Non-breaking spaces and React's text separators `<!-- -->` would break plain comparisons. */
const plain = (text: string): string =>
  text
    .replace(/[\u00a0\u202f]/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/<!-- -->/g, "")

const application = (overrides: Partial<SubmittedApplication> = {}): SubmittedApplication => ({
  number: 48,
  firstName: "Jana",
  lastName: "Nováková",
  accessToken: "token-48",
  terms: [
    {
      name: "1. týden",
      termNumber: 1,
      status: "CONFIRMED",
      priceCzk: 4500,
      includedInChange: true,
    },
    {
      name: "2. týden",
      termNumber: 2,
      status: "CONFIRMED",
      priceCzk: 4900,
      includedInChange: true,
    },
  ],
  ...overrides,
})

const confirmation = (overrides: Partial<SubmissionConfirmation> = {}): SubmissionConfirmation => ({
  email: "petra@example.com",
  locale: "cs",
  eventName: "Letní kemp 2027",
  organizationName: "Alpine Collective",
  bankAccount: "2900123456/2010",
  mustSetPassword: true,
  applications: [application()],
  ...overrides,
})

const waitlisted = (overrides: Partial<SubmittedApplication> = {}): SubmittedApplication =>
  application({
    terms: [{ name: "Září", termNumber: 1, status: "WAITLISTED", priceCzk: 1800 }],
    ...overrides,
  })

const setup = (
  options: { link?: string | null; sendError?: Error; balances?: ChangeEmailBalances } = {},
): {
  mailer: ApplicationConfirmationMailer
  sendEmail: jest.Mock
  createLink: jest.Mock
  /** What the queue worker does with a queued confirmation: render it, then send it. */
  deliver: (data: SubmissionConfirmation) => Promise<void>
} => {
  const sendEmail: jest.Mock = jest.fn(() =>
    options.sendError ? Promise.reject(options.sendError) : Promise.resolve(),
  )
  const createLink = jest.fn(() =>
    Promise.resolve(options.link === undefined ? MAGIC_LINK : options.link),
  )
  const mailer = new ApplicationConfirmationMailer(
    { sendEmail } as unknown as EmailService,
    { createLink } as unknown as MagicLinkService,
    { frontendUrl: FRONTEND } as unknown as Config,
    {
      balances: jest.fn().mockResolvedValue(
        options.balances ?? {
          terms: [
            { termNumber: 1, owedCzk: 4500 },
            { termNumber: 2, owedCzk: 4900 },
          ],
        },
      ),
    } as unknown as ApplicationChangeEmailRepository,
  )
  const deliver = async (data: SubmissionConfirmation): Promise<void> => {
    const { subject, html } = await mailer.renderQueued({
      template: "SUBMISSION_CONFIRMATION",
      data,
    })
    await sendEmail(data.email, subject, html)
  }
  return { mailer, sendEmail, createLink, deliver }
}

/** Subject and body of the one e-mail that went out. */
const sent = (sendEmail: jest.Mock): { to: string; subject: string; html: string } => {
  expect(sendEmail).toHaveBeenCalledTimes(1)
  const [to, subject, html] = sendEmail.mock.calls[0] as [string, string, string]
  return { to, subject, html: plain(html) }
}

describe("ApplicationConfirmationMailer.renderQueued: submission confirmation", () => {
  afterEach(() => jest.restoreAllMocks())

  it("sends exactly one e-mail for one participant", async () => {
    const { sendEmail, deliver } = setup()

    await deliver(confirmation())

    const email = sent(sendEmail)
    expect(email.to).toBe("petra@example.com")
    expect(email.subject).toBe("Přihláška přijata: Letní kemp 2027")
    expect(email.html).toContain("Letní kemp 2027")
    expect(email.html).toContain("Jana Nováková")
  })

  it("sends still one e-mail for two participants, each with its own variable symbol and amount", async () => {
    const { sendEmail, deliver } = setup()

    await deliver(
      confirmation({
        applications: [
          application(),
          application({
            number: 49,
            firstName: "Petr",
            lastName: "Novák",
            accessToken: "token-49",
            terms: [{ name: "2. týden", termNumber: 2, status: "CONFIRMED", priceCzk: 4900 }],
          }),
        ],
      }),
    )

    const { html } = sent(sendEmail)
    expect(html).toContain("Jana Nováková")
    expect(html).toContain("Petr Novák")
    expect(html).toContain("48000")
    expect(html).toContain("49000")
    // Jana has two confirmed terms: each one is listed with its own symbol (US-137).
    expect(html).toContain("48001")
    expect(html).toContain("48002")
    // Petr has one confirmed term, so only the summary symbol is shown for him.
    expect(html).not.toContain("49002")
    expect(html).toContain("9 400 Kč")
    expect(html).toContain("4 900 Kč")
    expect(html).toContain("Každou přihlášku zaplaťte samostatně")
  })

  it("shows the status of every term and charges only the confirmed ones", async () => {
    const { sendEmail, deliver } = setup()

    await deliver(
      confirmation({
        applications: [
          application({
            terms: [
              { name: "1. týden", termNumber: 1, status: "CONFIRMED", priceCzk: 4500 },
              { name: "2. týden", termNumber: 2, status: "WAITLISTED", priceCzk: 4900 },
            ],
          }),
        ],
      }),
    )

    const { html } = sent(sendEmail)
    expect(html).toMatch(/1\. týden[\s\S]*?Potvrzeno[\s\S]*?2\. týden/)
    expect(html).toMatch(/2\. týden[\s\S]*?Náhradník/)
    expect(html).toContain("4 500 Kč")
    expect(html).not.toContain("9 400 Kč")
    expect(html).toContain("2900123456/2010")
    expect(html).toContain("Přihláška je zařazena mezi náhradníky.")
  })

  it("leaves out the payment details when everyone is waitlisted in every term, and says why", async () => {
    const { sendEmail, deliver } = setup()

    await deliver(
      confirmation({
        applications: [waitlisted(), waitlisted({ number: 50, accessToken: "t50" })],
      }),
    )

    const { html } = sent(sendEmail)
    expect(html).not.toContain("Variabilní symbol")
    expect(html).not.toContain("2900123456/2010")
    expect(html).toContain(
      "Pokud bude účast potvrzena, informujeme vás e-mailem. Zatím nic neplaťte.",
    )
  })

  it("shows payment details only for the application that has a confirmed term", async () => {
    const { sendEmail, deliver } = setup()

    await deliver(
      confirmation({
        applications: [application(), waitlisted({ number: 50, accessToken: "t50" })],
      }),
    )

    const { html } = sent(sendEmail)
    expect(html).toContain("48000")
    expect(html).not.toContain("50000")
  })

  it("links the magic link to an account without a password", async () => {
    const { sendEmail, createLink, deliver } = setup()

    await deliver(confirmation({ mustSetPassword: true }))

    expect(createLink).toHaveBeenCalledWith("petra@example.com")
    expect(sent(sendEmail).html).toContain(MAGIC_LINK.replace(/&/g, "&amp;"))
  })

  it("links the sign-in page to an account with a password and issues no magic link", async () => {
    const { sendEmail, createLink, deliver } = setup()

    await deliver(confirmation({ mustSetPassword: false }))

    expect(createLink).not.toHaveBeenCalled()
    const { html } = sent(sendEmail)
    expect(html).toContain(`${FRONTEND}/participant/login`)
    expect(html).not.toContain("magic-link")
  })

  it("falls back to the sign-in page and warns when no magic link can be issued", async () => {
    const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined)
    const { sendEmail, deliver } = setup({ link: null })

    await deliver(confirmation({ mustSetPassword: true }))

    expect(sent(sendEmail).html).toContain(`${FRONTEND}/participant/login`)
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it("links the confirmation page of every application", async () => {
    const { sendEmail, deliver } = setup()

    await deliver(
      confirmation({
        applications: [application(), application({ number: 49, accessToken: "token-49" })],
      }),
    )

    const { html } = sent(sendEmail)
    expect(html).toContain(`${FRONTEND}/apply/confirmation/token-48`)
    expect(html).toContain(`${FRONTEND}/apply/confirmation/token-49`)
  })

  it("writes the e-mail in English with English amounts when the application is English", async () => {
    const { sendEmail, deliver } = setup()

    await deliver(confirmation({ locale: "en", eventName: "Summer camp 2027" }))

    const { subject, html } = sent(sendEmail)
    expect(subject).toBe("Application received: Summer camp 2027")
    expect(html).toContain("We have received your application")
    expect(html).toContain("CZK 9,400")
    expect(html).toContain("Whole application variable symbol")
  })

  it("falls back to the sign-in page when the magic link cannot even be created", async () => {
    jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined)
    const { sendEmail, createLink, deliver } = setup()
    createLink.mockRejectedValue(new Error("db down"))

    await expect(deliver(confirmation())).resolves.toBeUndefined()

    expect(sent(sendEmail).html).toContain(`${FRONTEND}/participant/login`)
  })
})

describe("ApplicationConfirmationMailer.sendApplicationChange", () => {
  afterEach(() => jest.restoreAllMocks())

  const change = (overrides: Partial<ApplicationChange> = {}): ApplicationChange => ({
    email: "petra@example.com",
    locale: "cs",
    eventName: "Letní kemp 2027",
    organizationName: "Alpine Collective",
    bankAccount: "2900123456/2010",
    kind: "CONFIRMED",
    termName: "12.–18. 7. 2027",
    gender: "MALE",
    application: application({
      number: 49,
      firstName: "Petr",
      lastName: "Novák",
      accessToken: "token-49",
      terms: [
        {
          name: "12.–18. 7. 2027",
          termNumber: 1,
          status: "CONFIRMED",
          priceCzk: 4900,
          includedInChange: true,
        },
      ],
    }),
    isAmountChanged: false,
    ...overrides,
  })

  it.each([
    [
      "CONFIRMED",
      "Účast potvrzena",
      "Účast je potvrzená",
      "Účast v uvedeném termínu byla potvrzena. Platební údaje najdete níže.",
    ],
    [
      "WAITLISTED",
      "Zařazení mezi náhradníky",
      "Přihláška je mezi náhradníky",
      "Přihláška v uvedeném termínu byla zařazena mezi náhradníky. Pokud bude účast potvrzena, informujeme vás e-mailem. Za tento termín zatím nic neplaťte.",
    ],
    [
      "REJECTED",
      "Přihláška zamítnuta",
      "Přihláška byla zamítnuta",
      "Organizátor zamítl účast v uvedeném termínu. Přihláška v tomto termínu je zrušená. Zrušení nemusíte potvrzovat.",
    ],
    [
      "CONFIRMED_FROM_WAITLIST",
      "Účast potvrzena",
      "Účast je potvrzená",
      "Účast v uvedeném termínu byla potvrzena. Platební údaje najdete níže.",
    ],
    [
      "NO_BED_FREED",
      "Přihláška byla zrušena",
      "Přihláška byla zrušena",
      "Účast v uvedeném termínu nebyla potvrzena. Přihláška v tomto termínu je proto zrušená. Zrušení nemusíte potvrzovat.",
    ],
    [
      "CANCELLED",
      "Odhlášení potvrzeno",
      "Odhlášení je potvrzené",
      "Potvrzujeme odhlášení z uvedeného termínu. Přihláška v tomto termínu je zrušená.",
    ],
    [
      "CANCELLED_BY_ORGANIZER",
      "Přihláška zrušena organizátorem",
      "Přihláška byla zrušena organizátorem",
      "Organizátor zrušil přihlášku v uvedeném termínu, ve kterém byla vedena mezi náhradníky. Zrušení nemusíte potvrzovat.",
    ],
    [
      "WAITLISTED_AFTER_CONFIRMED",
      "Potvrzení účasti odvoláno",
      "Potvrzení účasti bylo odvoláno",
      "Organizátor odvolal potvrzení účasti v uvedeném termínu a zařadil přihlášku mezi náhradníky. Za tento termín zatím nic neplaťte. Pokud bude účast znovu potvrzena, informujeme vás e-mailem.",
    ],
  ] as const)("renders the approved cs notification for %s", async (kind, title, heading, body) => {
    const { mailer, sendEmail } = setup()
    await mailer.sendApplicationChange(
      change({
        locale: "cs",
        kind,
        isAmountChanged: kind === "CONFIRMED" || kind === "CONFIRMED_FROM_WAITLIST",
      }),
    )
    const { to, subject, html } = sent(sendEmail)
    expect(subject).toBe(`${title}: Letní kemp 2027`)
    expect(to).toBe("petra@example.com")
    expect(html).toContain(heading)
    expect(html).toContain(body)
    expect(html).toContain("Petr Novák")
    expect(html).toContain("12.–18. 7. 2027")
    expect(html).toContain('lang="cs"')
    expect(html).toContain(`href="${FRONTEND}/apply/confirmation/token-49"`)
    expect(html).toContain("Zobrazit přihlášku")
    expect(html).toContain("Alpine Collective · prostřednictvím Togeny")
  })

  it("renders the v2 mobile card, heading and 44 px button in the confirmation email", async () => {
    const { mailer, sendEmail } = setup()

    await mailer.sendApplicationChange(change())

    const { html } = sent(sendEmail)
    expect(html).toMatch(/@media[^{]*max-width:\s*480px/)
    expect(html).toContain('class="email-gutter"')
    expect(html).toContain(".email-gutter{padding:16px!important}")
    expect(html).toContain('class="email-content"')
    expect(html).toContain(".email-content{padding:24px!important}")
    expect(html).toContain(".email-heading{font-size:24px!important;line-height:32px!important}")
    const buttonStyle = html.match(/<a\b[^>]*style="([^"]*)"/)?.[1]
    expect(buttonStyle).toContain("line-height:1.25rem")
    expect(buttonStyle).toContain("padding-top:12px")
    expect(buttonStyle).toContain("padding-bottom:12px")
  })

  it("keeps TERMS_CHANGED for the term-change stories: the summary, payment details when the amount changed", async () => {
    const { mailer, sendEmail } = setup()

    await mailer.sendApplicationChange(
      change({
        isAmountChanged: true,
        kind: "TERMS_CHANGED",
        application: application({ number: 49 }),
      }),
    )

    const { html } = sent(sendEmail)
    expect(html).toContain("U vaší přihlášky se změnil stav")
    expect(html).toContain("9 400 Kč")
    expect(html).toContain("49000")
    expect(html).toContain("2900123456/2010")
  })

  it("renders individual payment instructions for multiple terms with scoped debt", async () => {
    const { mailer, sendEmail } = setup({
      balances: {
        terms: [
          { termNumber: 1, owedCzk: 2000 },
          { termNumber: 2, owedCzk: 3000 },
          { termNumber: 3, owedCzk: 2500 },
        ],
      },
    })
    await mailer.sendApplicationChange(
      change({
        kind: "TERMS_CHANGED",
        isAmountChanged: true,
        application: application({
          number: 49,
          terms: [
            {
              name: "První termín",
              termNumber: 1,
              status: "CONFIRMED",
              priceCzk: 2500,
              includedInChange: true,
            },
            {
              name: "Druhý termín",
              termNumber: 2,
              status: "CONFIRMED",
              priceCzk: 3000,
              includedInChange: true,
            },
          ],
        }),
      }),
    )

    const { html } = sent(sendEmail)
    expect(html).toContain("2900123456/2010")
    expect(html).toContain("2 000 Kč · 49001")
    expect(html).toContain("3 000 Kč · 49002")
    expect(html).not.toContain("5 000 Kč")
    expect(html).not.toContain("49000")
  })

  it("does not ask for a payment when the confirmed term is already paid", async () => {
    const { mailer, sendEmail } = setup({
      balances: {
        terms: [
          { termNumber: 1, owedCzk: 0 },
          { termNumber: 2, owedCzk: 7200 },
        ],
      },
    })
    await mailer.sendApplicationChange(change({ isAmountChanged: true }))
    const { html } = sent(sendEmail)
    expect(html).toContain("Účast v uvedeném termínu byla potvrzena.")
    expect(html).not.toContain("Platební údaje")
    expect(html).not.toContain("2900123456/2010")
  })

  it("sends the English e-mail of Figma frame 02 EN for a confirmation, with payment details", async () => {
    const { mailer, sendEmail } = setup()

    await mailer.sendApplicationChange(
      change({ locale: "en", isAmountChanged: true, termName: "12–18 Jul 2027" }),
    )

    const { html } = sent(sendEmail)
    expect(html).toContain("The place is confirmed")
    expect(html).toContain("The place in the term shown below has been confirmed.")
    expect(html).toContain("12–18 Jul 2027")
    expect(html).toContain("View application")
    expect(html).toContain("Alpine Collective · via Togena")
    expect(html).toContain('lang="en"')
  })

  it.each([
    [
      "CONFIRMED",
      "Place confirmed",
      "The place is confirmed",
      "The place in the term shown below has been confirmed. Payment details are included below.",
    ],
    [
      "WAITLISTED",
      "Application waitlisted",
      "The application is waitlisted",
      "The application for the term shown below has been waitlisted. We will e-mail you if the place is confirmed. Please do not pay for this term yet.",
    ],
    [
      "REJECTED",
      "Application rejected",
      "The application has been rejected",
      "The organiser has rejected the application for the term shown below. The application for this term is now cancelled. You do not need to confirm the cancellation.",
    ],
    [
      "CONFIRMED_FROM_WAITLIST",
      "Place confirmed",
      "The place is confirmed",
      "The place in the term shown below has been confirmed. Payment details are included below.",
    ],
    [
      "NO_BED_FREED",
      "Application cancelled",
      "Application cancelled",
      "The place in the term shown below was not confirmed. The application for this term is therefore cancelled. You do not need to confirm the cancellation.",
    ],
    [
      "CANCELLED",
      "Cancellation confirmed",
      "The cancellation is confirmed",
      "We confirm the cancellation for the term shown below. The application for this term is now cancelled.",
    ],
    [
      "CANCELLED_BY_ORGANIZER",
      "Application cancelled by the organiser",
      "The application has been cancelled by the organiser",
      "The organiser has cancelled the application for the term shown below, where it was on the waiting list. You do not need to confirm the cancellation.",
    ],
    [
      "WAITLISTED_AFTER_CONFIRMED",
      "Place confirmation withdrawn",
      "The place confirmation has been withdrawn",
      "The organiser has withdrawn the place confirmation for the term shown below and waitlisted the application. Please do not pay for this term yet. We will e-mail you if the place is confirmed again.",
    ],
  ] as const)("renders the approved en notification for %s", async (kind, title, heading, body) => {
    const { mailer, sendEmail } = setup()
    await mailer.sendApplicationChange(
      change({
        locale: "en",
        kind,
        isAmountChanged: kind === "CONFIRMED" || kind === "CONFIRMED_FROM_WAITLIST",
      }),
    )
    const { to, subject, html } = sent(sendEmail)
    expect(subject).toBe(`${title}: Letní kemp 2027`)
    expect(to).toBe("petra@example.com")
    expect(html).toContain(heading)
    expect(html).toContain(body)
    expect(html).toContain("Petr Novák")
    expect(html).toContain("12.–18. 7. 2027")
    expect(html).toContain('lang="en"')
    expect(html).toContain(`href="${FRONTEND}/apply/confirmation/token-49"`)
    expect(html).toContain("View application")
    expect(html).toContain("Alpine Collective · via Togena")
  })

  describe("payment details", () => {
    it.each(["CONFIRMED", "CONFIRMED_FROM_WAITLIST"] as const)(
      "%s: amount, account and variable symbol (Czech labels)",
      async (kind) => {
        const { mailer, sendEmail } = setup()

        await mailer.sendApplicationChange(change({ kind, isAmountChanged: true }))

        const { html } = sent(sendEmail)
        expect(html).toContain("Zbývá zaplatit")
        expect(html).toContain("4 500 Kč")
        expect(html).toContain("Bankovní účet")
        expect(html).toContain("2900123456/2010")
        expect(html).toContain("Variabilní symbol")
        expect(html).toContain("49001")
      },
    )

    it("labels them in English like the 02 EN frame", async () => {
      const { mailer, sendEmail } = setup()

      await mailer.sendApplicationChange(change({ locale: "en", isAmountChanged: true }))

      const { html } = sent(sendEmail)
      expect(html).toContain("Left to pay")
      expect(html).toContain("Bank account")
      expect(html).toContain("Variable symbol")
      expect(html).toContain("CZK 4,500")
    })

    it("lists each affected term with its own symbol when several terms change", async () => {
      const { mailer, sendEmail } = setup()

      await mailer.sendApplicationChange(
        change({ isAmountChanged: true, kind: "TERMS_CHANGED", application: application() }),
      )

      const { html } = sent(sendEmail)
      expect(html).toContain("9 400 Kč")
      expect(html).toContain("48000")
      expect(html).toContain("48001")
      expect(html).toContain("48002")
    })

    it.each([
      "WAITLISTED",
      "REJECTED",
      "CANCELLED",
      "NO_BED_FREED",
      "CANCELLED_BY_ORGANIZER",
    ] as const)("%s: none, even if a term is still marked confirmed", async (kind) => {
      const { mailer, sendEmail } = setup()

      await mailer.sendApplicationChange(change({ kind, isAmountChanged: true }))

      const { html } = sent(sendEmail)
      expect(html).not.toContain("Variabilní symbol")
      expect(html).not.toContain("Zbývá zaplatit")
      expect(html).not.toContain("2900123456/2010")
    })

    it("none in the e-mail of no. 13 either", async () => {
      const { mailer, sendEmail } = setup()

      await mailer.sendApplicationChange(
        change({ kind: "WAITLISTED_AFTER_CONFIRMED", isAmountChanged: true }),
      )

      expect(sent(sendEmail).html).not.toContain("Variabilní symbol")
    })
  })

  describe("the waitlist wording", () => {
    it.each(["cs", "en"] as const)("never mentions a place in the queue (%s)", async (locale) => {
      for (const kind of ["WAITLISTED", "WAITLISTED_AFTER_CONFIRMED"] as const) {
        const { mailer, sendEmail } = setup()

        await mailer.sendApplicationChange(change({ locale, kind }))

        // Only what the applicant reads, not the markup (`border`).
        const text = sent(sendEmail).html.replace(/<[^>]*>/g, " ")
        expect(text).toMatch(/náhradník|waitlist|waiting list/i)
        expect(text).not.toMatch(/pořadí|\bpozic|\d+\.\s*místo|position|\brank|queue|order/i)
        expect(text).not.toMatch(/čeká na (potvrzení|vyhodnocení)|awaiting/i)
      }
    })

    it("says the e-mail of no. 13 is not the first evaluation, unlike no. 3", async () => {
      const withdrawn = setup()
      const first = setup()

      await withdrawn.mailer.sendApplicationChange(change({ kind: "WAITLISTED_AFTER_CONFIRMED" }))
      await first.mailer.sendApplicationChange(change({ kind: "WAITLISTED" }))

      expect(sent(withdrawn.sendEmail).html).toContain("Potvrzení účasti bylo odvoláno")
      expect(sent(first.sendEmail).html).not.toContain("odvoláno")
    })
  })

  it("does not fail the caller when delivery fails", async () => {
    jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined)
    const { mailer } = setup({ sendError: new Error("boom") })

    await expect(mailer.sendApplicationChange(change())).resolves.toBeUndefined()
  })
})
