import type { ReactNode } from "react"

import { Card } from "@/components/ui/card"
import { formatDateRange } from "@/lib/date"

import type { groupByEvent } from "@/features/participant/components/ApplicationGroups/lib/application-groups"
import { ApplicationRow } from "@/features/participant/components/ApplicationRow"

export function EventApplications({
  group: { id, applications, startsOn, endsOn },
  renderBoardBadge,
}: {
  group: ReturnType<typeof groupByEvent>[number]
  renderBoardBadge?: (applicationId: string) => ReactNode
}) {
  return (
    <section
      aria-labelledby={`event-${id}`}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-col gap-0.5">
        <h2
          id={`event-${id}`}
          className="text-xl font-semibold"
        >
          {applications[0].eventName}
        </h2>
        <p className="text-sm text-muted-foreground">
          {[
            applications[0].organizationContact.name,
            startsOn && endsOn ? formatDateRange(startsOn, endsOn, { shouldShowYear: true }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <Card className="gap-0 divide-y divide-border overflow-hidden p-0">
        {applications.map((application) => (
          <ApplicationRow
            key={application.id}
            application={application}
            boardBadge={renderBoardBadge?.(application.id)}
          />
        ))}
      </Card>
    </section>
  )
}
