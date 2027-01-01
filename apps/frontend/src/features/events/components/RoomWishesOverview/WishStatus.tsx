import { CircleCheck, TriangleAlert, UserRoundX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import type { RoomWish } from "@/features/events/api/room-assignments"

const icons = { impossible: UserRoundX, unfulfilled: TriangleAlert, fulfilled: CircleCheck }

export function WishStatus({
  status,
  isStandalone,
}: {
  status: RoomWish["status"]
  isStandalone: boolean
}) {
  const { t } = useTranslation("events")
  const Icon = icons[status]
  return (
    <Badge
      variant={
        status === "fulfilled" ? "success" : status === "unfulfilled" ? "warning" : "neutral"
      }
      className={cn(
        "[&>svg]:size-4",
        status === "impossible" &&
          (isStandalone
            ? "border-transparent bg-wash"
            : "border-border bg-card text-muted-foreground"),
      )}
    >
      {isStandalone ? null : <Icon aria-hidden />}
      {t(`roomWishes.${status}`)}
    </Badge>
  )
}
