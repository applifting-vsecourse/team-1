import { ROUTES } from "@/app/routes"

import type { OrganizerEvent } from "@/features/events/api/events"

type SetupEvent = Pick<
  OrganizerEvent,
  | "missing"
  | "termCount"
  | "allTermsStarted"
  | "evaluationModePending"
  | "registrationLaunchedAt"
  | "scheduledRegistrationAt"
>

export function eventSetupSteps(event: SetupEvent) {
  const hasTerm = !event.missing.includes("TERM") && !event.allTermsStarted
  const steps = [
    {
      id: "TERM",
      isDone: hasTerm,
      title: "overview.setup.termStep",
      hint: event.allTermsStarted ? "registration.addUpcomingTerm" : "overview.setup.termNow",
      link: {
        label: event.allTermsStarted
          ? "terms.add"
          : hasTerm
            ? "publicPage.editTerms"
            : "overview.setup.addTerm",
        to: ROUTES.organizer.eventTerms,
      },
    },
    {
      id: "ROOM",
      // Without a term, the rooms step stays open even though no term is missing rooms.
      isDone: !event.missing.includes("ROOM") && event.termCount > 0,
      title: "overview.setup.roomStep",
      hint: "overview.setup.roomNow",
      link: { label: "overview.setup.setCapacity", to: ROUTES.organizer.eventRooms },
    },
    {
      id: "EVALUATION_MODE",
      isDone: !event.evaluationModePending,
      title: "overview.setup.settingsStep",
      hint: "overview.setup.settingsNow",
      link: { label: "overview.setup.openSettings", to: ROUTES.organizer.eventSettings },
    },
    {
      id: "LAUNCH",
      isDone: Boolean(event.registrationLaunchedAt ?? event.scheduledRegistrationAt),
      title: "registration.title",
      hint: "registration.setupHint",
      link: null,
    },
  ] as const
  const current = steps.find((step) => !step.isDone)
  const done = steps.filter((step) => step.isDone).length
  const items = steps.map((step) => {
    const isCurrent = step === current
    // Keep completed terms and rooms editable while the event is in preparation.
    const canEdit = step.isDone && (step.id === "TERM" || step.id === "ROOM")
    const shouldShowLink = isCurrent || canEdit || (step.id === "EVALUATION_MODE" && !step.isDone)
    return { ...step, isCurrent, link: shouldShowLink ? step.link : null }
  })
  return { done, items }
}

export type SetupStep = ReturnType<typeof eventSetupSteps>["items"][number]
