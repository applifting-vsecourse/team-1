import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { CollapsibleTrigger } from "@/components/ui/collapsible"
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
        // On a phone past the date tile, so the button's text lines up under the name.
        "col-span-full justify-self-start max-lg:ml-12 lg:col-span-1 lg:row-start-1",
        hasCapacity ? "lg:col-start-3" : "lg:col-start-2",
      )}
    >
      {/* The trigger stretches over the card: the whole row opens it. */}
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          size="lg"
          className="group after:absolute after:inset-0 after:cursor-pointer after:content-[''] has-[>svg]:px-3"
        >
          <span>
            {t("participantCount", { count: participantsCount })}
            <span className="sr-only"> · {name}</span>
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 group-data-[state=open]:rotate-180"
          />
        </Button>
      </CollapsibleTrigger>
    </div>
  )
}
