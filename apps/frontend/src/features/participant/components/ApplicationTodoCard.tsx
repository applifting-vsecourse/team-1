import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { TaskCard } from "@/components/molecules/TaskCard"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { termTitle } from "@/lib/term-label"

import type { MyApplication } from "@/features/participant/api/applications"
import { TodoRow } from "@/features/participant/components/TodoRow"
import { todoTasks, type TodoTask } from "@/features/participant/lib/todo-tasks"

/**
 * „Co zbývá zařídit“ at the top of the page: the debt, then a transport to choose for each term.
 * The first row's button is the page's main action (teal), the others are outline. Nothing is
 * drawn when nothing is left.
 */
// Figma (Design system v2): #633 Moje přihláška (přihlašovatel) · Co zbývá zařídit · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-14684 (360 px: 28045-15271, bez dluhu: 28130-14148 / 28130-14662)
export function ApplicationTodoCard({ application }: { application: MyApplication }) {
  const { t } = useTranslation("participant")
  const tasks = todoTasks(application)
  if (tasks.length === 0) return null

  const row = (task: TodoTask, index: number) => {
    const variant = index === 0 ? "default" : "outline"
    if (task.kind === "payment") {
      const { amountCzk, terms, deadline } = task.payment
      return (
        <TodoRow
          key="payment"
          title={t("detail.tasks.pay", { amount: formatCzk(amountCzk) })}
          description={[
            ...terms.map(termTitle),
            deadline ? t("list.dueOn", { date: formatDate(deadline) }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          action={
            <Button
              asChild
              size="lg"
              variant={variant}
              className="w-full sm:w-auto"
            >
              <a href="#payments">{t("detail.tasks.paymentDetails")}</a>
            </Button>
          }
        />
      )
    }
    return (
      <TodoRow
        key={task.term.termId}
        title={t("detail.steps.transport")}
        description={termTitle(task.term)}
        action={
          <Button
            asChild
            size="lg"
            variant={variant}
            className="w-full sm:w-auto"
          >
            <Link
              to={ROUTES.participant.applicationTransport}
              hash={`transport-${task.term.termId}`}
              params={{ applicationId: application.id }}
            >
              {t("detail.tasks.transport")}
            </Link>
          </Button>
        }
      />
    )
  }

  return (
    <TaskCard
      role="region"
      aria-labelledby="application-tasks"
      className="gap-0 p-0 pt-1"
    >
      <h2
        id="application-tasks"
        className="px-4 pt-3 pb-1 font-semibold"
      >
        {t("detail.tasks.title")}
      </h2>
      {tasks.map(row)}
    </TaskCard>
  )
}
