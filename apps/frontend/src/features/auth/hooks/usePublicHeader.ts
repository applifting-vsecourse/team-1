import { createElement } from "react"

import { PublicAccountAction } from "@/features/auth/components/PublicAccountAction"
import { useSession } from "@/features/auth/hooks/useSession"

/**
 * The session-aware parts of the public header, spread into `PublicLayout`: the account action
 * („Přihlásit se“ / „Moje akce“ / „Moje přihlášky“) and „Pro organizátory“, which a signed-in
 * organizer doesn't see — the pitch is for those who aren't organizers yet (a participant still is
 * one: Airbnb „Airbnb your home“, Eventbrite „Create events“).
 */
export function usePublicHeader() {
  const { user } = useSession()
  return {
    headerAction: createElement(PublicAccountAction),
    hasOrganizersLink: user?.accountType !== "ORGANIZER",
  }
}
