import { useIsMutating, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { applicationsKeyOf } from "@/lib/queryKeys"
import { termLine, termTitle } from "@/lib/term-label"

import { saveRoomWishes, type MyApplicationTerm } from "@/features/participant/api/applications"
import { participantApplicationKeys } from "@/features/participant/api/queryKeys"
import { RoomWishesForm } from "@/features/participant/components/RoomWishesForm"
import { TaskChoiceDialog } from "@/features/participant/components/TaskChoiceDialog"
import { TodoRow } from "@/features/participant/components/TodoRow"

/** A participant can answer „No wishes“ until the room assignments are published. */
export function WishesTodoRow({
  applicationId,
  term,
  variant,
}: {
  applicationId: string
  term: MyApplicationTerm
  variant: "default" | "outline"
}) {
  const { t } = useTranslation("participant")
  const client = useQueryClient()
  const title = t("termDetail.roomWishes")
  const description = termTitle(term)
  const isFormSaving =
    useIsMutating({
      mutationKey: participantApplicationKeys.roomWishes(applicationId, term.termId),
    }) > 0

  return (
    <TodoRow
      title={title}
      description={description}
      action={
        <TaskChoiceDialog
          title={title}
          description={termLine(term)}
          actionLabel={t("detail.tasks.arrangeLabel", { task: `${title}, ${description}` })}
          variant={variant}
          isFormSaving={isFormSaving}
          choice={
            term.room === undefined
              ? {
                  question: t("detail.tasks.wishesQuestion"),
                  enter: t("roomWishes.add"),
                  decline: t("detail.steps.wishesDecline"),
                  onDecline: async () => {
                    await saveRoomWishes(applicationId, term.termId, [], true, "participant")
                    await client.invalidateQueries({ queryKey: applicationsKeyOf("participant") })
                  },
                }
              : undefined
          }
          renderForm={(close, back) => (
            <RoomWishesForm
              applicationId={applicationId}
              term={term}
              onClose={close}
              onBack={back}
            />
          )}
        />
      }
    />
  )
}
