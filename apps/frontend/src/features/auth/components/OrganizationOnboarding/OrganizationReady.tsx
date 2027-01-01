import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import Camp from "@/assets/illustrations/camp.svg?react"
import { Seo } from "@/components/atoms/Seo"
import { Button } from "@/components/ui/button"

import { RegistrationLayout } from "@/features/auth/components/RegistrationLayout/RegistrationLayout"

// Figma (Design system v2): Registrace organizátora / Hotovo · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27462-9214 (mobile 27462-9282)
export function OrganizationReady() {
  const { t } = useTranslation("auth")
  return (
    <RegistrationLayout
      isSignedIn
      step={null}
    >
      <Seo title={t("registration.readyTitle")} />
      <Camp className="h-24 w-32 self-center" />
      <h1 className="text-center text-2xl font-bold">{t("registration.readyTitle")}</h1>
      <Button
        asChild
        size="lg"
        className="w-full"
      >
        <Link to={ROUTES.organizer.newEvent}>{t("registration.createFirstEvent")}</Link>
      </Button>
    </RegistrationLayout>
  )
}
