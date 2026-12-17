import { Trash2, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

import type { Invitation, Member } from "@/features/organizers/api/organizers"

import { OrganizerRow } from "./OrganizerRow"

const COLUMNS = "md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_12.5rem_2.75rem] md:gap-4"

export function OrganizerList({
  members,
  invitations,
  currentUserId,
  highlightedId,
  onRemove,
  onCancel,
}: {
  members: Member[]
  invitations: Invitation[]
  currentUserId: string
  /** The invitation just sent. */
  highlightedId?: string
  onRemove: (member: Member) => void
  onCancel: (invitationId: string) => void
}) {
  const { t } = useTranslation("organizers")

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div
        aria-hidden
        className={cn(
          "hidden h-10 items-center border-b bg-wash px-4 text-sm font-semibold",
          COLUMNS,
        )}
      >
        <span>{t("columns.name")}</span>
        <span>{t("columns.email")}</span>
        <span>{t("columns.status")}</span>
      </div>
      <ul className="divide-y">
        {members.map((member) => (
          <OrganizerRow
            key={member.userId}
            className={COLUMNS}
            name={member.name}
            email={member.email}
            isYou={member.userId === currentUserId}
            status={<Badge variant="positive">{t("active")}</Badge>}
            action={
              member.userId === currentUserId
                ? undefined
                : {
                    label: t("remove"),
                    icon: Trash2,
                    isDestructive: true,
                    onSelect: () => onRemove(member),
                  }
            }
          />
        ))}
        {invitations.map((invitation) => (
          <OrganizerRow
            key={invitation.id}
            className={cn(COLUMNS, invitation.id === highlightedId && "bg-accent")}
            email={invitation.email}
            status={
              <Badge
                variant="neutral"
                className="border-transparent bg-wash"
              >
                {t("invited")}
              </Badge>
            }
            action={{
              label: t("cancelInvitation"),
              icon: X,
              onSelect: () => onCancel(invitation.id),
            }}
          />
        ))}
      </ul>
    </Card>
  )
}
