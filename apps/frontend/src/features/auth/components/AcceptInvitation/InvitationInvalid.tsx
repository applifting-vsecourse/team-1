import { Link } from "@tanstack/react-router"
import { Link2Off } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import { StatusIcon } from "@/features/auth/components/StatusIcon"

// Figma (Design system v2): #11 / Přijetí pozvánky · pozvánka už neplatí / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-240212
// Figma (Design system v2): #11 / Přijetí pozvánky · pozvánka už neplatí / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-240303
export function InvitationInvalid() {
  const { t } = useTranslation("auth")

  return (
    <>
      <StatusIcon
        icon={Link2Off}
        tone="error"
      />
      <h1 className="text-center text-2xl font-bold">{t("invitation.invalidTitle")}</h1>
      <p className="text-center text-muted-foreground">{t("invitation.invalidDescription")}</p>
      <Button
        asChild
        variant="outline"
        size="lg"
        className="h-12 w-full"
      >
        <Link to={ROUTES.home}>{t("invitation.home")}</Link>
      </Button>
    </>
  )
}
