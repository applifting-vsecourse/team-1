import { useTranslation } from "react-i18next"

import type { AssignmentTeamMember } from "@/features/events/api/room-assignments"

import { UnassignedTeamRow } from "./UnassignedTeamRow"

/** The organizing team without a bed, above the participants, who get a heading of their own then. */
export function UnassignedTeamGroup({
  members,
  isDisabled,
  onAssign,
}: {
  members: AssignmentTeamMember[]
  isDisabled: boolean
  onAssign: (member: AssignmentTeamMember) => void
}) {
  const { t } = useTranslation("events")
  return (
    <>
      <section
        aria-label={t("roomAssignments.teamGroup")}
        className="border-t border-border pb-1"
      >
        <h5 className="px-3 pt-3 pb-1 text-sm font-semibold">{t("roomAssignments.teamGroup")}</h5>
        <ul>
          {members.map((member) => (
            <UnassignedTeamRow
              key={member.teamMemberTermId}
              member={member}
              isDisabled={isDisabled}
              onAssign={() => onAssign(member)}
            />
          ))}
        </ul>
      </section>
      <h5 className="border-t border-border px-3 pt-3 pb-1 text-sm font-semibold">
        {t("roomAssignments.participantsGroup")}
      </h5>
    </>
  )
}
