import { useTranslation } from "react-i18next"

import { AccordionTrigger } from "@/components/ui/accordion"

export function TransportCardParticipantCount({
  name,
  participantsCount,
}: {
  name: string
  participantsCount: number
}) {
  const { t } = useTranslation("transport")

  return (
    <div className="col-span-full row-start-2 justify-self-start lg:col-span-1 lg:col-start-2 lg:row-start-1">
      {/* Share the accordion's focus and expanded state across the whole row. */}
      <AccordionTrigger className="min-h-control items-center gap-2 px-2 py-0 text-sm font-medium text-link after:absolute after:inset-0 after:cursor-pointer after:content-[''] hover:bg-action-subtle hover:no-underline [&>svg]:size-5">
        <span>
          {t("participantCount", { count: participantsCount })}
          <span className="sr-only"> · {name}</span>
        </span>
      </AccordionTrigger>
    </div>
  )
}
