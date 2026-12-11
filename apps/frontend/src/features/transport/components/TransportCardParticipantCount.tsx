import { useTranslation } from "react-i18next"

import { AccordionTrigger } from "@/components/ui/accordion"
import { cn } from "@/lib/utils"

export function TransportCardParticipantCount({
  name,
  hasCapacity,
  participantsCount,
}: {
  name: string
  hasCapacity: boolean
  participantsCount: number
}) {
  const { t } = useTranslation("transport")

  return (
    <div
      className={cn(
        "col-span-full justify-self-start lg:col-span-1 lg:row-start-1",
        hasCapacity ? "lg:col-start-3" : "lg:col-start-2",
      )}
    >
      {/* Share the accordion's focus and expanded state across the whole row. */}
      <AccordionTrigger className="min-h-control items-center gap-2 px-2 py-0 text-base font-normal text-link after:absolute after:inset-0 after:cursor-pointer after:content-[''] hover:bg-action-subtle hover:no-underline [&>svg]:size-5">
        <span>
          <span className="underline">{t("participantCount", { count: participantsCount })}</span>
          <span className="sr-only"> · {name}</span>
        </span>
      </AccordionTrigger>
    </div>
  )
}
