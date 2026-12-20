import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

import type { ProgramCopyResult } from "@/features/program/api/program"
import { formatDay } from "@/features/program/lib/days"

// Figma: Zkopírováno s překryvem · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-17225 (360 px: 24910-20575)
export function CopyProgramOverlaps({ overlaps }: { overlaps: ProgramCopyResult["overlaps"] }) {
  const { t } = useTranslation("program")
  if (overlaps.length === 0) return null

  return (
    <Alert variant="warning">
      <Collapsible className="col-start-2 min-w-0">
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className="group -ml-2 h-auto min-h-control max-w-full px-2 text-left whitespace-normal text-link"
          >
            {t("copy.overlapHeading", { count: overlaps.length })}
            <ChevronDown
              aria-hidden
              className="group-data-[state=open]:rotate-180"
            />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <AlertDescription className="text-foreground">
            {overlaps
              .map((item) =>
                t(item.startTime && item.endTime ? "copy.overlapTimed" : "copy.overlapResultItem", {
                  from: item.startTime,
                  to: item.endTime,
                  first: item.first,
                  second: item.second,
                  date: formatDay(item.date),
                }),
              )
              .join(" ")}
          </AlertDescription>
        </CollapsibleContent>
      </Collapsible>
    </Alert>
  )
}
