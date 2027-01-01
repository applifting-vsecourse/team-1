import type { PublicEvent } from "@/features/application-form/api/publicEvent"
import { ApplicationFormForLink } from "@/features/application-form/components/ApplicationFormContainer/ApplicationFormForLink"

/**
 * Connects the form to the API and moves on to the confirmation page. Keyed by the link: a client
 * navigation from one application link to another may keep this component mounted, and the form
 * of the first event must not carry its entries (or its saved draft) over to the second.
 */
export function ApplicationFormContainer({ token, event }: { token: string; event: PublicEvent }) {
  return (
    <ApplicationFormForLink
      key={token}
      token={token}
      event={event}
    />
  )
}
