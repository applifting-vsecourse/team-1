import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { TaskChoiceDialog } from "@/features/participant/components/TaskChoiceDialog"
import type { TaskChoice } from "@/features/participant/components/TaskChoiceForm"
import { TodoRow } from "@/features/participant/components/TodoRow"

export type RestrictionTask = TaskChoice & {
  isFormSaving?: boolean
  renderForm: (close: () => Promise<void>, back?: () => void) => ReactNode
}

export function RestrictionTodoRow({
  kind,
  participant,
  task,
  variant,
}: {
  kind: "meals" | "health"
  participant: string
  task: RestrictionTask
  variant: "default" | "outline"
}) {
  const { t } = useTranslation("participant")
  const title = t(kind === "meals" ? "detail.meals" : "detail.health")
  return (
    <TodoRow
      title={title}
      action={
        <TaskChoiceDialog
          title={title}
          description={participant}
          actionLabel={t("detail.tasks.arrangeLabel", { task: title })}
          variant={variant}
          choice={task}
          isFormSaving={task.isFormSaving}
          renderForm={task.renderForm}
        />
      }
    />
  )
}
