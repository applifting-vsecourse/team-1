import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionActions } from "@/components/molecules/SectionActions"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Button } from "@/components/ui/button"

import { teamQueryOptions, type TeamMember } from "@/features/team/api/team"
import { RemoveTeamMemberDialog } from "@/features/team/components/RemoveTeamMemberDialog"
import { TeamCards } from "@/features/team/components/TeamCards"
import { TeamMemberDialog } from "@/features/team/components/TeamMemberDialog/TeamMemberDialog"
import { TeamTable } from "@/features/team/components/TeamTable"
import { useIsMobileTeamList } from "@/features/team/hooks/useIsMobileTeamList"

import { TeamMemberHealthAccessDialog } from "./-TeamMemberHealthAccessDialog"

export const Route = createFileRoute("/organizer/_app/events/$eventId/team")({
  component: TeamRoute,
})

type Dialog = { kind: "add" } | { kind: "edit" | "remove" | "healthAccess"; memberId: string }

// Figma: Organizační tým · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28311-140482
// Empty states: 28319-28137 (desktop), 28319-28375 (mobile).
function TeamRoute() {
  const { eventId } = Route.useParams()
  const { t } = useTranslation("team")
  const team = useQuery(teamQueryOptions(eventId))
  const isMobile = useIsMobileTeamList()
  const [dialog, setDialog] = useState<Dialog | null>(null)

  if (team.error) {
    return (
      <ErrorState
        title={t("errorTitle")}
        error={team.error}
        onRetry={() => void team.refetch()}
      />
    )
  }
  if (!team.data) return <LoadingState />

  const { members, terms, mealOptions } = team.data
  const selectedMember =
    dialog && "memberId" in dialog ? members.find(({ id }) => id === dialog.memberId) : undefined
  const close = () => setDialog(null)
  const list = {
    members,
    terms,
    onEdit: (member: TeamMember) => setDialog({ kind: "edit", memberId: member.id }),
    onRemove: (member: TeamMember) => setDialog({ kind: "remove", memberId: member.id }),
    onHealthAccess: (member: TeamMember) =>
      setDialog({ kind: "healthAccess", memberId: member.id }),
  }
  const addButton = (size: "lg" | "xl") => (
    <Button
      type="button"
      size={size}
      onClick={() => setDialog({ kind: "add" })}
    >
      <Plus aria-hidden />
      {t("add")}
    </Button>
  )

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("title")} />
      <SectionHeader
        isTitleHidden
        title={t("title")}
      />
      {members.length === 0 ? (
        <EmptyState
          title={t("empty.title")}
          message={t("empty.message")}
          action={addButton("xl")}
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <p className="order-2 text-sm text-muted-foreground lg:order-1">
              {t("count", { count: members.length })}
            </p>
            <SectionActions
              className="order-1 lg:order-2"
              primary={addButton("lg")}
            />
          </div>
          {isMobile ? <TeamCards {...list} /> : <TeamTable {...list} />}
        </>
      )}
      {dialog?.kind === "add" || (dialog?.kind === "edit" && selectedMember) ? (
        <TeamMemberDialog
          eventId={eventId}
          terms={terms}
          mealOptions={mealOptions}
          member={selectedMember ?? null}
          onClose={close}
        />
      ) : null}
      {dialog?.kind === "healthAccess" && selectedMember ? (
        <TeamMemberHealthAccessDialog
          member={selectedMember}
          onClose={close}
        />
      ) : null}
      {dialog?.kind === "remove" && selectedMember ? (
        <RemoveTeamMemberDialog
          eventId={eventId}
          terms={terms}
          member={selectedMember}
          onClose={close}
        />
      ) : null}
    </div>
  )
}
