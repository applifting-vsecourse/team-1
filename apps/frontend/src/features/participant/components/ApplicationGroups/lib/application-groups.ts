import type { MyApplication } from "@/features/participant/api/applications"

/** Over once every term is archived or has ended: terms are archived the day after they end (D-110). */
export const isPast = (application: MyApplication, today: string) =>
  application.terms.every(({ status, endsOn }) => status === "ARCHIVED" || endsOn < today)

export const isCancelled = (application: MyApplication) =>
  application.terms.every(({ status }) => status === "CANCELLED")

/** Applications of one event, in the order given, with the days their terms span. */
export function groupByEvent(applications: MyApplication[]) {
  const groups = new Map<string, [MyApplication, ...MyApplication[]]>()
  for (const application of applications) {
    const key = application.eventId ?? application.id
    const group = groups.get(key)
    if (group) group.push(application)
    else groups.set(key, [application])
  }
  return Array.from(groups, ([id, group]) => {
    const terms = group.flatMap((application) => application.terms)
    const startsOn = terms.map((term) => term.startsOn).sort()[0]
    const endsOn = terms
      .map((term) => term.endsOn)
      .sort()
      .at(-1)
    return { id, applications: group, startsOn, endsOn }
  })
}
