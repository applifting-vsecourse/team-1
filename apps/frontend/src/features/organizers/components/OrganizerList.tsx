import { Trash2, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { Invitation, Member } from "@/features/organizers/api/organizers"

import { OrganizerRow, type OrganizerEntry } from "./OrganizerRow"
import { OrganizerTable } from "./OrganizerTable"

export function OrganizerList({
  members,
  invitations,
  currentUserId,
  onRemove,
  onCancel,
}: {
  members: Member[]
  invitations: Invitation[]
  currentUserId: string
  onRemove: (member: Member) => void
  onCancel: (invitationId: string) => void
}) {
  const { t } = useTranslation("organizers")
  const entries: OrganizerEntry[] = [
    ...members.map((member) => {
      const isYou = member.userId === currentUserId
      return {
        key: member.userId,
        name: member.name,
        email: member.email,
        isYou,
        status: <Badge variant="positive">{t("active")}</Badge>,
        action: isYou
          ? undefined
          : {
              label: t("remove"),
              icon: Trash2,
              isDestructive: true,
              onSelect: () => onRemove(member),
            },
      }
    }),
    ...invitations.map((invitation) => ({
      key: invitation.id,
      email: invitation.email,
      status: <Badge variant="warning">{t("invited")}</Badge>,
      action: {
        label: t("cancelInvitation"),
        icon: X,
        onSelect: () => onCancel(invitation.id),
      },
    })),
  ]

  // Figma (Design system v2): #11 / Organizátoři · seznam / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-226196
  return (
    <div className="overflow-hidden rounded-lg border border-border-strong bg-card">
      <div className="hidden md:block">
        <OrganizerTable entries={entries} />
      </div>
      <ul className="divide-y md:hidden">
        {entries.map(({ key, ...entry }) => (
          <OrganizerRow
            key={key}
            {...entry}
          />
        ))}
      </ul>
    </div>
  )
}
