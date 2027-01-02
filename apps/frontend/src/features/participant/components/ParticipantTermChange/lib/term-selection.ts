import type {
  MyApplication,
  ParticipantChangeOptions,
} from "@/features/participant/api/applications"
import type { ChangeMode } from "@/features/participant/components/ParticipantTermChange/lib/change-impact"

type Choice = {
  mode: ChangeMode
  application: MyApplication
  options: ParticipantChangeOptions | undefined
  /** What the applicant picked; the first possible term stands in until then. */
  sourceId: string | undefined
  targetId: string | undefined
  /** Only the initial single term can skip the field (`undefined`). An empty field needs a choice. */
  cancelId: string | undefined
}

/** Which terms leave and join the application with the current choice in the dialog. */
export function termSelection({
  mode,
  application,
  options,
  sourceId,
  targetId,
  cancelId,
}: Choice) {
  const archivedIds = application.terms
    .filter((term) => term.status === "ARCHIVED")
    .map((term) => term.termId)
  const active =
    options?.terms.filter((term) => term.selected && !archivedIds.includes(term.id)) ?? []
  const available = options?.terms.filter((term) => !term.selected) ?? []
  const replaceable = active.filter((term) => term.canReplace)
  const source = replaceable.find((term) => term.id === sourceId) ?? replaceable[0]
  const target = available.find((term) => term.id === targetId) ?? available[0]
  const removed =
    mode === "cancel"
      ? cancelId === "all" || (cancelId === undefined && active.length === 1)
        ? active
        : active.filter((term) => term.id === cancelId)
      : source
        ? [source]
        : []
  const removedStatuses = application.terms.flatMap(({ termId, status }) => {
    if (status === "CANCELLED" || status === "ARCHIVED") return []
    return removed.some(({ id }) => id === termId) ? [{ termId, status }] : []
  })
  const hasRemovedBed = removedStatuses.some(({ status }) => status === "CONFIRMED")
  const kept = active.filter((term) => !removed.includes(term))
  const selectedIds = [
    ...archivedIds,
    ...(mode === "cancel"
      ? kept.map((term) => term.id)
      : [
          ...active.filter((term) => term.id !== source?.id).map((term) => term.id),
          ...(target ? [target.id] : []),
        ]),
  ]
  const canSubmit = removed.length > 0 && (mode === "cancel" || Boolean(target))
  const hasPaid = removed.some((term) => term.paidCzk > 0)
  return {
    active,
    available,
    replaceable,
    source,
    target,
    removed,
    removedStatuses,
    hasRemovedBed,
    hasPaid,
    currentIds: [...archivedIds, ...active.map((term) => term.id)],
    selectedIds,
    canSubmit,
  }
}
