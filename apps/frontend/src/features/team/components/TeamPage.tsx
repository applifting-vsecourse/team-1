import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Button } from "@/components/ui/button"

import { teamQueryOptions, type TeamMember } from "@/features/team/api/team"
import { RemoveTeamMemberDialog } from "@/features/team/components/RemoveTeamMemberDialog"
import { TeamCards } from "@/features/team/components/TeamCards"
import { TeamMemberDialog } from "@/features/team/components/TeamMemberDialog"
import { TeamTable } from "@/features/team/components/TeamTable"
import { useIsMobileTeamList } from "@/features/team/hooks/useIsMobileTeamList"

type Dialog =
  { kind: "add" } | { kind: "edit"; member: TeamMember } | { kind: "remove"; member: TeamMember }

export function TeamPage({ eventId }: { eventId: string }) {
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
  const close = () => setDialog(null)
  const list = {
    members,
    terms,
    onEdit: (member: TeamMember) => setDialog({ kind: "edit", member }),
    onRemove: (member: TeamMember) => setDialog({ kind: "remove", member }),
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
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-sm text-muted-foreground sm:order-1">
              {t("count", { count: members.length })}
            </p>
            <div className="order-1 max-sm:*:w-full sm:order-2">{addButton("lg")}</div>
          </div>
          {isMobile ? <TeamCards {...list} /> : <TeamTable {...list} />}
        </>
      )}
      {dialog?.kind === "add" || dialog?.kind === "edit" ? (
        <TeamMemberDialog
          eventId={eventId}
          terms={terms}
          mealOptions={mealOptions}
          member={dialog.kind === "edit" ? dialog.member : null}
          onClose={close}
        />
      ) : null}
      {dialog?.kind === "remove" ? (
        <RemoveTeamMemberDialog
          eventId={eventId}
          terms={terms}
          member={dialog.member}
          onClose={close}
        />
      ) : null}
    </div>
  )
}
