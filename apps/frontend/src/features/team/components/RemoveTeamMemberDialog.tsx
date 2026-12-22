import { isNetworkError } from "ky"
import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { notify } from "@/lib/notify"
import { termTitle } from "@/lib/term-label"

import type { TeamMember, TeamTerm } from "@/features/team/api/team"
import { TeamRoomLockNotice } from "@/features/team/components/TeamRoomLockNotice"
import { useRemoveTeamMember } from "@/features/team/hooks/useTeamMutations"
import { lockedMemberRooms } from "@/features/team/lib/locked-member-rooms"

type RemoveTeamMemberDialogProps = {
  eventId: string
  terms: TeamTerm[]
  member: TeamMember
  onClose: () => void
}

// Figma (Design system v2): Odebrat člena · Potvrzení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-35894 (mobile 28319-36177)
export function RemoveTeamMemberDialog({
  eventId,
  terms,
  member,
  onClose,
}: RemoveTeamMemberDialogProps) {
  const { t } = useTranslation(["team", "common"])
  const remove = useRemoveTeamMember(eventId, member.id)
  const lockedRooms = lockedMemberRooms(member.terms)
  const freedBeds = member.terms.flatMap((memberTerm) => {
    const term = terms.find(({ id }) => id === memberTerm.termId)
    return memberTerm.roomName && term ? [{ room: memberTerm.roomName, term: termTitle(term) }] : []
  })

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !remove.isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 p-4 max-sm:px-3 sm:max-w-120 sm:p-6"
        closeButtonDisabled={remove.isPending}
      >
        <DialogHeader>
          <DialogTitle>{t("removeDialog.title")}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col rounded-md bg-muted p-3">
          <span className="font-semibold">{member.name}</span>
          <span className="text-sm text-muted-foreground">{member.function}</span>
        </div>
        {freedBeds.map(({ room, term }) => (
          <p
            key={`${room}-${term}`}
            className="text-sm text-muted-foreground"
          >
            {t("removeDialog.bed", { room, term })}
          </p>
        ))}
        <TeamRoomLockNotice names={lockedRooms.map(({ name }) => name)} />
        {remove.isError ? (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>
              {isNetworkError(remove.error) ? t("common:state.offline") : remove.error.message}
            </AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={remove.isPending}
            onClick={onClose}
          >
            {t("removeDialog.cancel")}
          </Button>
          <PendingButton
            type="button"
            variant="destructive"
            size="lg"
            isPending={remove.isPending}
            onClick={() =>
              remove.mutate(
                lockedRooms.map(({ id }) => id),
                {
                  onSuccess: () => {
                    notify.success(t("toast.removed"))
                    onClose()
                  },
                },
              )
            }
          >
            {remove.isPending
              ? t("removeDialog.removing")
              : t(lockedRooms.length ? "removeDialog.confirmLocked" : "removeDialog.confirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
