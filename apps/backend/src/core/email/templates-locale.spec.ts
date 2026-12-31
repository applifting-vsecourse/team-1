import * as React from "react"
import { prerender } from "react-dom/static"
import { Locale, LOCALES } from "./locale"
import ApplicationChange, { applicationChangeSubject } from "./templates/application-change"
import ConfirmationWithdrawn, {
  confirmationWithdrawnSubject,
} from "./templates/application-change-confirmation-withdrawn"
import ApplicationConfirmation, {
  applicationConfirmationSubject,
} from "./templates/application-confirmation"
import TermCancelled, { termCancelledSubject } from "./templates/application-term-cancelled"
import ChangeEmail, { changeEmailSubject } from "./templates/change-email"
import ChangeEmailNotice, { changeEmailNoticeSubject } from "./templates/change-email-notice"
import DocumentReturnedEmail, { documentReturnedSubject } from "./templates/document-returned"
import MagicLink, { magicLinkSubject } from "./templates/magic-link"
import OrganizerInvite, { organizerInviteSubject } from "./templates/organizer-invite"
import PaymentCorrectionEmail, { paymentCorrectionSubject } from "./templates/payment-correction"
import PaymentOverdue, { paymentOverdueSubject } from "./templates/payment-overdue"
import PaymentReceivedEmail, { paymentReceivedSubject } from "./templates/payment-received"
import ResetPassword, { resetPasswordSubject } from "./templates/reset-password"
import VerifyEmail, { verifyEmailSubject } from "./templates/verify-email"

// @react-email/render needs --experimental-vm-modules under jest, so the plain React renderer is used.
const render = async (element: React.ReactElement): Promise<string> => {
  const { prelude } = await prerender(element)
  return (await new Response(prelude).text()).replace(/<!-- -->/g, "")
}

const templates: Record<
  string,
  (locale: Locale) => { subject: string; element: React.ReactElement }
> = {
  "application-confirmation": (locale) => ({
    subject: applicationConfirmationSubject(locale, "Camp"),
    element: React.createElement(ApplicationConfirmation, {
      ...ApplicationConfirmation.PreviewProps,
      locale,
    }),
  }),
  "application-change": (locale) => ({
    subject: applicationChangeSubject(locale, "Camp", "CONFIRMED"),
    element: React.createElement(ApplicationChange, { ...ApplicationChange.PreviewProps, locale }),
  }),
  "application-change-confirmation-withdrawn": (locale) => ({
    subject: confirmationWithdrawnSubject(locale, "Camp"),
    element: React.createElement(ConfirmationWithdrawn, {
      ...ConfirmationWithdrawn.PreviewProps,
      locale,
    }),
  }),
  "application-term-cancelled": (locale) => ({
    subject: termCancelledSubject(locale, "Camp"),
    element: React.createElement(TermCancelled, { ...TermCancelled.PreviewProps, locale }),
  }),
  "payment-correction": (locale) => ({
    subject: paymentCorrectionSubject(locale, "Camp"),
    element: React.createElement(PaymentCorrectionEmail, {
      ...PaymentCorrectionEmail.PreviewProps,
      locale,
    }),
  }),
  "payment-overdue": (locale) => ({
    subject: paymentOverdueSubject(locale, "Camp"),
    element: React.createElement(PaymentOverdue, { ...PaymentOverdue.PreviewProps, locale }),
  }),
  "document-returned": (locale) => ({
    subject: documentReturnedSubject(locale, "Camp"),
    element: React.createElement(DocumentReturnedEmail, {
      ...DocumentReturnedEmail.PreviewProps,
      locale,
    }),
  }),
  "payment-received": (locale) => ({
    subject: paymentReceivedSubject(locale, "Term"),
    element: React.createElement(PaymentReceivedEmail, {
      ...PaymentReceivedEmail.PreviewProps,
      locale,
    }),
  }),
  "magic-link": (locale) => ({
    subject: magicLinkSubject(locale),
    element: React.createElement(MagicLink, { url: "https://example.com/l", locale }),
  }),
  "reset-password": (locale) => ({
    subject: resetPasswordSubject(locale),
    element: React.createElement(ResetPassword, {
      username: "Petra",
      url: "https://example.com/r",
      locale,
    }),
  }),
  "organizer-invite": (locale) => ({
    subject: organizerInviteSubject(locale, "Camp"),
    element: React.createElement(OrganizerInvite, { ...OrganizerInvite.PreviewProps, locale }),
  }),
  "change-email": (locale) => ({
    subject: changeEmailSubject(locale),
    element: React.createElement(ChangeEmail, { ...ChangeEmail.PreviewProps, locale }),
  }),
  "change-email-notice": (locale) => ({
    subject: changeEmailNoticeSubject(locale),
    element: React.createElement(ChangeEmailNotice, { ...ChangeEmailNotice.PreviewProps, locale }),
  }),
  "verify-email": (locale) => ({
    subject: verifyEmailSubject(locale),
    element: React.createElement(VerifyEmail, { url: "https://example.com/v", locale }),
  }),
}

describe.each(Object.keys(templates))("template %s", (name) => {
  it("renders subject and body per locale, the texts differ and <html lang> matches", async () => {
    const rendered = await Promise.all(
      LOCALES.map(async (locale) => {
        const { subject, element } = templates[name](locale)
        return { locale, subject, html: await render(element) }
      }),
    )

    for (const { locale, subject, html } of rendered) {
      expect(subject.length).toBeGreaterThan(0)
      expect(html.length).toBeGreaterThan(0)
      expect(html).toMatch(new RegExp(`<html[^>]* lang="${locale}"`))
    }
    const [first, ...rest] = rendered
    for (const other of rest) {
      expect(other.subject).not.toBe(first.subject)
      expect(other.html).not.toBe(first.html)
    }
  })
})

it("includes the corrected debt and transfer details in e-mail 16", async () => {
  const html = await render(
    React.createElement(PaymentCorrectionEmail, {
      ...PaymentCorrectionEmail.PreviewProps,
      debts: [
        {
          termNumber: 1,
          amountCzk: 1200,
          variableSymbol: "12345001",
        },
        { termNumber: 2, amountCzk: 500, variableSymbol: "12345002" },
      ],
    }),
  )
  expect(html).toContain("Zbývá zaplatit")
  expect(html).toMatch(/1[\s\u00a0\u202f]200/)
  expect(html).toContain("123456789/2010")
  expect(html).toContain("12345001")
  expect(html).toContain("12345002")
  expect(html).not.toContain("Zaplaťte do")
})

it("tells the participant the confirmed, substitute and awaiting-evaluation results of changed terms", async () => {
  const terms = [
    { name: "First", status: "CONFIRMED" as const },
    { name: "Second", status: "WAITLISTED" as const },
    { name: "Third", status: "TO_EVALUATE" as const },
  ]
  const [en, cs] = await Promise.all(
    LOCALES.map((locale) =>
      render(
        React.createElement(ApplicationChange, {
          ...ApplicationChange.PreviewProps,
          locale,
          kind: "TERMS_CHANGED",
          terms,
          payment: null,
        }),
      ),
    ),
  )
  for (const html of [en, cs]) {
    for (const term of terms) expect(html).toContain(term.name)
  }
  expect(en).toContain("Waitlisted")
  expect(en).toContain("Confirmed")
  expect(en).not.toContain("payment due")
  expect(en).toContain("Awaiting evaluation")
  expect(cs).toContain("Potvrzeno")
  expect(cs).not.toContain("Zbývá zaplatit")
  expect(cs).toContain("Náhradník")
  expect(cs).toContain("Čeká na vyhodnocení")
})

it.each(["REJECTED", "CANCELLED"] as const)(
  "gives refund advice for %s only when the term has a payment",
  async (kind) => {
    for (const locale of LOCALES) {
      const mail = (hadPayment: boolean): Promise<string> =>
        render(
          React.createElement(ApplicationChange, {
            ...ApplicationChange.PreviewProps,
            kind,
            locale,
            hadPayment,
            payment: null,
          }),
        )
      const expected =
        locale === "cs"
          ? "Informace o případném vrácení platby vám sdělí organizátor."
          : "The organiser will let you know about any possible refund."
      expect(await mail(true)).toContain(expected)
      expect(await mail(false)).not.toContain(expected)
    }
  },
)

it("renders one overdue notice with the supplied application balance and each confirmed term reference", async () => {
  const html = await render(
    React.createElement(PaymentOverdue, {
      ...PaymentOverdue.PreviewProps,
      amountDueCzk: 3500,
      terms: [
        { termLabel: "Termín A", amountCzk: 2400, variableSymbol: "2027001001" },
        { termLabel: "Termín B", amountCzk: 1100, variableSymbol: "2027001002" },
      ],
    }),
  )
  expect(html).toContain("Zbývá zaplatit")
  expect(html).toContain("Termín A")
  expect(html).toContain("Termín B")
  expect(html).toMatch(/3[\s\u00a0\u202f]500/)
  expect(html).toMatch(/1[\s\u00a0\u202f]100/)
  for (const reference of ["2027001000", "2027001001", "2027001002"])
    expect(html).toContain(reference)
  expect(html).toContain(PaymentOverdue.PreviewProps.organizerEmail)
})
