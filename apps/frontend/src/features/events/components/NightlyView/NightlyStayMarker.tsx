import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

import type { NightlyStayChange } from "@/features/events/api/rooms"
import { NightlyStayBadge } from "@/features/events/components/NightlyView/NightlyStayBadge"

export function NightlyStayMarker({
  kind,
  change,
}: {
  kind: NightlyStayChange["kind"]
  change?: NightlyStayChange
}) {
  const fullName = change && `${change.firstName} ${change.lastName}`.trim()
  if (!fullName) {
    return (
      <NightlyStayBadge
        kind={kind}
        change={change}
      />
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <NightlyStayBadge
          kind={kind}
          change={change}
          fullName={fullName}
        />
      </TooltipTrigger>
      <TooltipContent>{fullName}</TooltipContent>
    </Tooltip>
  )
}
