import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Button } from "@/components/ui/button"

// Figma (Design system v2): Rozřazování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-103726 (360 px: 28384-103838)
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
          <Plus aria-hidden />
          {t("rooms.add")}
        </Button>
      </div>
    </div>
  )
}
