import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import {
  participantChangeOptionsQueryOptions,
  type MyApplication,
} from "@/features/participant/api/applications"
import type { ChangeMode } from "@/features/participant/components/ParticipantTermChange/lib/change-impact"
import { termSelection } from "@/features/participant/components/ParticipantTermChange/lib/term-selection"

/** The options of the change and what the applicant has picked in the dialog. */
export function useTermChoice(application: MyApplication, mode: ChangeMode) {
  const options = useQuery(participantChangeOptionsQueryOptions(application.id))
  const [sourceId, setSourceId] = useState<string>()
  const [targetId, setTargetId] = useState<string>()
  const [cancelId, setCancelId] = useState<string>()
  const [cancelOptions, setCancelOptions] = useState<ReadonlySet<string>>()
  const selection = termSelection({
    mode,
    application,
    options: options.data,
    sourceId,
    targetId,
    cancelId,
  })

  // Only the initial load may skip the choice. A refresh can leave a different term.
  const { active } = selection
  if (
    mode === "cancel" &&
    options.data &&
    (cancelOptions?.size !== active.length || active.some(({ id }) => !cancelOptions.has(id)))
  ) {
    setCancelOptions(new Set(active.map(({ id }) => id)))
    if (cancelOptions || active.length !== 1) setCancelId("")
  }

  return {
    options,
    isImmediate: options.data?.canChangeImmediately ?? true,
    selection,
    cancelId,
    setSourceId,
    setTargetId,
    setCancelId,
  }
}
