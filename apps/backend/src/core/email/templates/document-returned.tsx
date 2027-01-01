import { changeMessages } from "@/core/email/change-messages"
import type { Locale } from "@/core/email/locale"
import { ChangeLayout } from "@/core/email/templates/application-change-layout"

export const documentReturnedSubject = (locale: Locale, eventName: string): string =>
  changeMessages[locale].DOCUMENT_RETURNED.subject(eventName)

export interface DocumentReturnedEmailProps {
  locale: Locale
  eventName: string
  organizationName: string
  participant: string
  documentName: string
  applicationUrl: string
}

// The return reason is left out on purpose: it may hold a health detail and stays in the application (D-394).
export function DocumentReturnedEmail({
  locale,
  eventName,
  organizationName,
  participant,
  documentName,
  applicationUrl,
}: DocumentReturnedEmailProps) {
  return (
    <ChangeLayout
      locale={locale}
      message={changeMessages[locale].DOCUMENT_RETURNED}
      eventName={eventName}
      participant={participant}
      organizationName={organizationName}
      details={[{ label: locale === "cs" ? "Dokument" : "Document", value: documentName }]}
      buttonUrl={applicationUrl}
    />
  )
}

DocumentReturnedEmail.PreviewProps = {
  locale: "cs",
  eventName: "Letní kemp 2027",
  organizationName: "Togena",
  participant: "Jana Nováková",
  documentName: "Potvrzení o bezinfekčnosti",
  applicationUrl: "https://example.com/apply/confirmation/example",
} satisfies DocumentReturnedEmailProps

export default DocumentReturnedEmail
