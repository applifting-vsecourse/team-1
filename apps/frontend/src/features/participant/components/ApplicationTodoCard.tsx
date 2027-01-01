import { useTranslation } from "react-i18next"

import { TaskCard } from "@/components/molecules/TaskCard"
import type { DocumentState } from "@/lib/documents"

import type { MyApplication } from "@/features/participant/api/applications"
import { DocumentTodoRow } from "@/features/participant/components/DocumentTodoRow"
import { PaymentTodoRow } from "@/features/participant/components/PaymentTodoRow"
import {
  RestrictionTodoRow,
  type RestrictionTask,
} from "@/features/participant/components/RestrictionTodoRow"
import { TransportTodoRow } from "@/features/participant/components/TransportTodoRow"
import { WishesTodoRow } from "@/features/participant/components/WishesTodoRow"
import { todoTasks, type TodoTask } from "@/features/participant/lib/todo-tasks"

/**
 * „Co zbývá zařídit“ at the top of the page: everything that is still missing in the order of D-319 (the debt, transport, meals, health, roommate wishes).
 * The first row's button is the page's main action (teal), the others are outline. Nothing is
 * drawn when nothing is left.
 */
// Figma (Design system v2): Moje přihláška · Co zbývá zařídit · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-88629 (mobil: 28384-89036)
export function ApplicationTodoCard({
  application,
  documents = [],
  restrictionTasks,
  onShowPayment,
}: {
  application: MyApplication
  /** The documents of the event with what this application handed in (D-394). */
  documents?: DocumentState[]
  restrictionTasks: Record<"meals" | "health", RestrictionTask>
  onShowPayment: () => void
}) {
  const { t } = useTranslation("participant")
  const tasks = todoTasks(application, documents)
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
            onShowPayment={onShowPayment}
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
      case "document":
        return (
          <DocumentTodoRow
            key={`document-${task.document.id}`}
            applicationId={applicationId}
            document={task.document}
            task={task.task}
            variant={variant}
          />
        )
      default:
        return (
          <RestrictionTodoRow
            key={task.kind}
            kind={task.kind}
            participant={`${application.firstName} ${application.lastName} · ${application.eventName}`}
            task={restrictionTasks[task.kind]}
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
