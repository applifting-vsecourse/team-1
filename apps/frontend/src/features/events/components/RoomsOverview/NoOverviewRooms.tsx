import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// Figma (Design system v2): Rozřazování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-103726 (360 px: 28384-103838)
export function NoOverviewRooms({
  isInRoomList,
  isReadOnly,
  onAddRoom,
}: {
  isInRoomList: boolean
  isReadOnly: boolean
  onAddRoom?: (trigger: HTMLButtonElement) => void
}) {
  const { t } = useTranslation("events")
  const className = cn(
    "px-6 print:hidden",
    isInRoomList
      ? "border-t border-border"
      : "rounded-lg border border-border-strong nested:border-border",
  )
  return isReadOnly ? (
    <EmptyState
      className={className}
      message={t("rooms.empty")}
    />
  ) : (
    <div className={className}>
      <EmptyState
        message={t("rooms.empty")}
        action={
          <Button
            size="lg"
            onClick={(event) => onAddRoom?.(event.currentTarget)}
          >
            <Plus aria-hidden />
            {t("rooms.add")}
          </Button>
        }
      />
    </div>
  )
}
