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
  const [cancelId, setCancelId] = useState("all")

  return {
    options,
    isImmediate: options.data?.canChangeImmediately ?? true,
    selection: termSelection({
      mode,
      application,
      options: options.data,
      sourceId,
      targetId,
      cancelId,
    }),
    cancelId,
    setSourceId,
    setTargetId,
    setCancelId,
  }
}
