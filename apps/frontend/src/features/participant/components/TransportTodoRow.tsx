import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import { termTitle } from "@/lib/term-label"

import type { MyApplicationTerm } from "@/features/participant/api/applications"
import { TodoRow } from "@/features/participant/components/TodoRow"

/** A transport to choose for one term. */
export function TransportTodoRow({
  applicationId,
  term,
  variant,
}: {
  applicationId: string
  term: MyApplicationTerm
  variant: "default" | "outline"
}) {
  const { t } = useTranslation("participant")
  return (
    <TodoRow
      title={t("detail.steps.transport")}
      description={termTitle(term)}
      action={
        <Button
          asChild
          size="lg"
          variant={variant}
        >
          <Link
            to={ROUTES.participant.applicationTransport}
            hash={`transport-${term.termId}`}
            params={{ applicationId }}
          >
            {t("detail.tasks.transport")}
          </Link>
        </Button>
      }
    />
  )
}
