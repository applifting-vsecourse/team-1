import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

/** What to do with a link that no longer resets the password. */
export function ResetLinkInvalid() {
  const { t } = useTranslation("auth")

  return (
    <div className="mx-auto mb-6 flex w-full max-w-60 flex-col gap-4 text-center md:max-w-92">
      <p className="text-muted-foreground">{t("passwordReset.invalidDescription")}</p>
      <Button
        asChild
        size="lg"
      >
        <Link to={ROUTES.organizer.forgotPassword}>{t("magicLink.sendNew")}</Link>
      </Button>
    </div>
  )
}
