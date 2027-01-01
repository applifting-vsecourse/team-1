import { useTranslation } from "react-i18next"

import { TaskCard } from "@/components/molecules/TaskCard"

import type { OrganizerEvent } from "@/features/events/api/events"
import { eventSetupSteps } from "@/features/events/components/EventSetupSteps/lib/event-setup-steps"

import { EventSetupItem } from "./EventSetupItem"

// The evaluation mode is configured in event settings and still gates sharing the application link.
export function EventSetupSteps({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  const { done, items } = eventSetupSteps(event)

  return (
    <TaskCard className="gap-4 p-4 pt-5 md:p-6 md:pt-8">
      <div className="flex items-center gap-3">
        <h2 className="flex-1 text-xl font-bold tracking-tight">{t("overview.setup.title")}</h2>
        <span className="text-sm font-medium text-muted-foreground">
          {t("overview.setup.progress", { done, total: items.length })}
        </span>
      </div>
      <ol
        aria-label={t("overview.setup.steps")}
        className="flex flex-col gap-1"
      >
        {items.map((step, index) => (
          <EventSetupItem
            key={step.id}
            step={step}
            number={index + 1}
            event={event}
          />
        ))}
      </ol>
    </TaskCard>
  )
}
