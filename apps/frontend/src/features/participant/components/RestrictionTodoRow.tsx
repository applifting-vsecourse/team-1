import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import { TodoRow } from "@/features/participant/components/TodoRow"

/**
 * Meals or health, once for the whole application: a button that opens the form and the
 * „I have no restriction“ answer next to it (`noneAction`, which the route supplies because the
 * save belongs to the meals and health features).
 */
export function RestrictionTodoRow({
  applicationId,
  kind,
  noneAction,
  variant,
}: {
  applicationId: string
  kind: "meals" | "health"
  noneAction: ReactNode
  variant: "default" | "outline"
}) {
  const { t } = useTranslation("participant")
  return (
    <TodoRow
      title={t(kind === "meals" ? "detail.meals" : "detail.health")}
      action={
        <span className="flex flex-col gap-2 sm:flex-row">
          <Button
            asChild
            size="lg"
            variant={variant}
          >
            <Link
              to={
                kind === "meals"
                  ? ROUTES.participant.applicationMeals
                  : ROUTES.participant.applicationHealth
              }
              params={{ applicationId }}
            >
              {t("detail.tasks.enterRestriction")}
            </Link>
          </Button>
          {noneAction}
        </span>
      }
    />
  )
}
