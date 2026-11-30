import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import { useSession } from "@/features/auth/hooks/useSession"
import { accountHome } from "@/features/auth/lib/account-home"

/**
 * The action on the right of the public header, aware of the session (Luma, Airbnb): signed out
 * „Přihlásit se“, a signed-in organizer „Moje akce“ and a participant „Moje přihlášky“ into their
 * area; the admin has no area, so nothing. Nothing while the session loads, so „Přihlásit se“
 * doesn't flash for a signed-in user.
 */
// Figma (Design system v2): Togena / Navigation / Public header · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27609-4438
export function PublicAccountAction() {
  const { t } = useTranslation()
  const { user, isPending } = useSession()

  if (isPending) return null
  if (user?.accountType === "ADMIN") return null

  const target = user
    ? {
        to: accountHome(user),
        label: t(
          user.accountType === "ORGANIZER"
            ? "publicHeader.myEvents"
            : "publicHeader.myApplications",
        ),
      }
    : { to: ROUTES.participant.login, label: t("publicHeader.signIn") }

  return (
    <Button
      asChild
      variant="outline"
    >
      <Link to={target.to}>{target.label}</Link>
    </Button>
  )
}
