import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Button } from "@/components/ui/button"

export function NoAssignmentRooms({
  onAddRoom,
}: {
  onAddRoom: (trigger: HTMLButtonElement) => void
}) {
  const { t } = useTranslation("events")
  return (
    <div className="flex min-w-0 flex-1 scroll-mt-32 flex-col gap-3 md:scroll-mt-24">
      <div className="flex flex-col items-center gap-3 rounded-lg border border-border-strong p-10 text-center nested:border-border">
        <EmptyState message={t("rooms.empty")} />
        <Button
          size="lg"
          onClick={(event) => onAddRoom(event.currentTarget)}
        >
          {t("rooms.add")}
        </Button>
      </div>
    </div>
  )
}
