import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { TaskCard } from "@/components/molecules/TaskCard"

import type { MyApplication } from "@/features/participant/api/applications"
import { PaymentTodoRow } from "@/features/participant/components/PaymentTodoRow"
import { RestrictionTodoRow } from "@/features/participant/components/RestrictionTodoRow"
import { TransportTodoRow } from "@/features/participant/components/TransportTodoRow"
import { WishesTodoRow } from "@/features/participant/components/WishesTodoRow"
import { todoTasks, type TodoTask } from "@/features/participant/lib/todo-tasks"

/**
 * „Co zbývá zařídit“ at the top of the page: everything that is still missing in the order of D-270 (the debt, transport, meals, health, roommate wishes).
 * The first row's button is the page's main action (teal), the others are outline. Nothing is
 * drawn when nothing is left.
 */
// Figma (Design system v2): #633 Moje přihláška (přihlašovatel) · Co zbývá zařídit · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-14684 (360 px: 28045-15271, bez dluhu: 28130-14148 / 28130-14662)
export function ApplicationTodoCard({
  application,
  noRestrictionActions,
}: {
  application: MyApplication
  /** The „I have no restriction“ answers; the meals and health features own their saves. */
  noRestrictionActions: { meals: ReactNode; health: ReactNode }
}) {
  const { t } = useTranslation("participant")
  const tasks = todoTasks(application)
  if (tasks.length === 0) return null

  const row = (task: TodoTask, index: number) => {
    const variant = index === 0 ? "default" : "outline"
    const applicationId = application.id
    switch (task.kind) {
      case "payment":
        return (
          <PaymentTodoRow
            key="payment"
            task={task.payment}
            variant={variant}
          />
        )
      case "transport":
        return (
          <TransportTodoRow
            key={`transport-${task.term.termId}`}
            applicationId={applicationId}
            term={task.term}
            variant={variant}
          />
        )
      case "wishes":
        return (
          <WishesTodoRow
            key={`wishes-${task.term.termId}`}
            applicationId={applicationId}
            term={task.term}
            variant={variant}
          />
        )
      default:
        return (
          <RestrictionTodoRow
            key={task.kind}
            applicationId={applicationId}
            kind={task.kind}
            noneAction={noRestrictionActions[task.kind]}
            variant={variant}
          />
        )
    }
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
