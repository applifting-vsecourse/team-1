import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

/** On to the meals; a plain disabled button while the health form is being saved. */
export function GoMealsButton({
  applicationId,
  isDisabled,
}: {
  applicationId: string
  isDisabled: boolean
}) {
  const { t } = useTranslation("health")

  return (
    <Button
      asChild={!isDisabled}
      variant="outline"
      size="lg"
      className="w-full sm:w-auto sm:self-start"
      type="button"
      disabled={isDisabled}
    >
      {isDisabled ? (
        t("goMeals")
      ) : (
        <Link
          to={ROUTES.participant.applicationMeals}
          params={{ applicationId }}
          replace
        >
          {t("goMeals")}
        </Link>
      )}
    </Button>
  )
}
