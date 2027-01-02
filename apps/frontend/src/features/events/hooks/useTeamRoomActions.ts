import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"

import {
  setTeamBed,
  type AssignmentRoom,
  type AssignmentTeamMember,
} from "@/features/events/api/room-assignments"
import type { useRoomLockConfirmation } from "@/features/events/hooks/useRoomLockConfirmation"

export function useTeamRoomActions({
  term,
  confirmRoomChange,
  confirmPlacement,
  refresh,
  notifyFailure,
}: {
  term: { eventId: string; termId: string }
  confirmRoomChange: ReturnType<typeof useRoomLockConfirmation>["confirm"]
  confirmPlacement: (room: AssignmentRoom, name: string, isMove: boolean) => void
  refresh: () => Promise<void>
  notifyFailure: (error: Error) => void
}) {
  const { t } = useTranslation("events")
  const [team, setTeam] = useState<{
    member: AssignmentTeamMember
    currentRoomId: string | null
    overCapacity?: { roomId: string; confirmedRoomIds: string[] }
  } | null>(null)
  const openTeam = (member: AssignmentTeamMember, currentRoomId: string | null = null) =>
    setTeam({ member, currentRoomId })
  const teamBed = useMutation({
    networkMode: "always",
    mutationFn: ({
      member,
      target,
      confirmedRoomIds,
    }: {
      member: AssignmentTeamMember
      source?: AssignmentRoom
      target?: AssignmentRoom
      confirmedRoomIds: string[]
    }) =>
      setTeamBed(
        term.eventId,
        term.termId,
        member.teamMemberTermId,
        target?.id ?? null,
        false,
        confirmedRoomIds,
      ),
    onSuccess: (_, { member, source, target }) => {
      if (target) confirmPlacement(target, member.name, Boolean(source))
      else void refresh().then(() => notify.success(t("roomAssignments.teamRemoved"), member.name))
    },
    onError: (error, { member, source, target, confirmedRoomIds }) => {
      if (target && apiErrorCode(error) === "TEAM_BED_OVER_CAPACITY") {
        setTeam({
          member,
          currentRoomId: source?.id ?? null,
          overCapacity: { roomId: target.id, confirmedRoomIds },
        })
        return
      }
      notifyFailure(error)
      void refresh()
    },
  })
  const changeTeamBed = (
    member: AssignmentTeamMember,
    source?: AssignmentRoom,
    target?: AssignmentRoom,
  ) => {
    if (teamBed.isPending) {
      notify.warning(t("roomAssignments.teamSaving"))
      return
    }
    confirmRoomChange(
      {
        rooms: [source, target],
        name: member.name,
        kind: target ? (source ? "move" : "assign") : "remove",
        destination: target?.name,
      },
      (confirmedRoomIds) => teamBed.mutate({ member, source, target, confirmedRoomIds }),
    )
  }
  return { team, openTeam, changeTeamBed, closeTeam: () => setTeam(null) }
}
