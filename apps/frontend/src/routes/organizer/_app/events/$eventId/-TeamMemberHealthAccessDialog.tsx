import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { HEALTH_ACCESS_PAGE_SIZE } from "@/features/event-overview/api/healthAccessLog"
import { HealthAccessPages } from "@/features/event-overview/components/HealthAccessPages"
import { useHealthAccessPages } from "@/features/event-overview/hooks/useHealthAccessPages"
import type { TeamMember } from "@/features/team/api/team"

// Figma (Design system v2): #1396 Dialog · přístupy ke zdravotním údajům člena · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28427-61449 (360 px: node-id=28427-61923)
/** Who viewed, entered or changed the meal restrictions of a member; never the restrictions themselves. */
export function TeamMemberHealthAccessDialog({
  member,
  onClose,
}: {
  member: Pick<TeamMember, "id" | "name" | "function">
  onClose: () => void
}) {
  const { t } = useTranslation(["team", "eventOverview", "common"])
  const pages = useHealthAccessPages({ teamMemberId: member.id })
  // A retry after an error has no data of its own, so the page left behind returns as a placeholder.
  const isRetry = pages.isPlaceholderData && pages.errorUpdateCount > 0
  const isAllowed = Boolean(pages.data) && !pages.error && !isRetry

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto p-6 sm:max-w-130">
        <DialogHeader>
          <DialogTitle>{t("eventOverview:healthAccess.title")}</DialogTitle>
          <DialogDescription className="sr-only">
            {t("team:healthAccess.description", { name: member.name })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-0.5 wrap-anywhere">
          <span className="text-sm font-semibold">{member.name}</span>
          <span className="text-xs text-muted-foreground">
            {/* With several pages the pagination already says how many there are. */}
            {isAllowed && (pages.data?.total ?? 0) <= HEALTH_ACCESS_PAGE_SIZE
              ? t("team:healthAccess.subtitle", {
                  function: member.function,
                  count: pages.data?.total ?? 0,
                })
              : member.function}
          </span>
        </div>
        <HealthAccessPages
          {...pages}
          isRetry={isRetry}
          layout="dialog"
        />
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          onClick={onClose}
        >
          {t("common:close")}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
