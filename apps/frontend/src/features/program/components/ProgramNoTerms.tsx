import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/molecules/EmptyState"
import { Button } from "@/components/ui/button"

/** An event without terms has no program yet: send the organizer to add one. */
export function ProgramNoTerms({ eventId }: { eventId: string }) {
  const { t } = useTranslation("program")
  return (
    <EmptyState
      message={t("noTerms")}
      action={
        <Button
          asChild
          size="lg"
        >
          <Link
            to={ROUTES.organizer.eventTerms}
            params={{ eventId }}
          >
            {t("noTermsAction")}
          </Link>
        </Button>
      }
    />
  )
}
