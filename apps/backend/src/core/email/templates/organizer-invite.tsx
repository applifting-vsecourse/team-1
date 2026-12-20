import { AccountEmail } from "@/core/email/email-kit"
import type { Locale } from "@/core/email/locale"

const copy: Record<
  Locale,
  {
    subject: (organizationName: string) => string
    greeting: string
    body: (inviterName: string, organizationName: string) => string
    warning: string
    button: string
  }
> = {
  en: {
    subject: (organizationName) => `Invitation to the organisation ${organizationName}`,
    greeting: "Hello,",
    body: (inviterName, organizationName) =>
      `${inviterName} has invited you to help manage the events of ${organizationName} in Togena. After you accept the invitation, you will set your name and password.`,
    warning: "If you were not expecting this invitation, ignore this e-mail.",
    button: "Accept invitation",
  },
  cs: {
    subject: (organizationName) => `Pozvánka do organizace ${organizationName}`,
    greeting: "Dobrý den,",
    body: (inviterName, organizationName) =>
      `${inviterName} vás zve ke správě akcí organizace ${organizationName} v Togeně. Po přijetí pozvánky si nastavíte jméno a heslo.`,
    warning: "Pokud pozvánku nečekáte, e-mail ignorujte.",
    button: "Přijmout pozvánku",
  },
}

export const organizerInviteSubject = (locale: Locale, organizationName: string): string =>
  copy[locale].subject(organizationName)

export interface OrganizerInviteProps {
  inviterName: string
  organizationName: string
  url: string
  locale: Locale
}

// No Figma frame yet (docs/emaily/KATALOG.md), so it is the layout of the other account e-mails.
// TEXTY.md gives no heading or preheader: the subject and the body stand in for them.
export const OrganizerInvite = ({
  inviterName,
  organizationName,
  url,
  locale,
}: OrganizerInviteProps): React.JSX.Element => {
  const text = copy[locale]
  const body = text.body(inviterName, organizationName)
  return (
    <AccountEmail
      locale={locale}
      preview={body}
      heading={text.subject(organizationName)}
      greeting={text.greeting}
      introduction={body}
      action={{ url, label: text.button }}
      warningTitle={text.warning}
    />
  )
}

// Preview data for `pnpm backend email:dev`.
OrganizerInvite.PreviewProps = {
  inviterName: "Jana Nováková",
  organizationName: "Letní kemp z. s.",
  url: "https://team-1.vsepractical.applifting.dev/organizer/invitation?token=preview",
  locale: "cs",
} satisfies OrganizerInviteProps

export default OrganizerInvite
