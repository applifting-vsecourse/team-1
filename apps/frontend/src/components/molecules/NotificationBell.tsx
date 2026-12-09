import { Bell } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

type NotificationBellProps = {
  /** Unread notifications; the badge is hidden at 0. */
  unreadCount: number
  onClick?: () => void
}

/**
 * The header entry to the notifications: a bell and the number of unread ones. Shared by the
 * areas; the organizer's bell reuses it. The count is system B „this is yours“: orange
 * with the number in ink, no edge, over the top right of the bell at every width (Figma F4).
 */
export function NotificationBell({ unreadCount, onClick }: NotificationBellProps) {
  const { t } = useTranslation("notifications")
  const label = unreadCount > 0 ? t("bell.labelUnread", { count: unreadCount }) : t("bell.label")

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      className="relative"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <Bell
        className="size-5"
        aria-hidden="true"
      />
      {unreadCount > 0 ? (
        <span
          aria-hidden="true"
          className="absolute top-1 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-warm px-1.5 text-xs font-semibold text-brand-warm-foreground"
        >
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      ) : null}
    </Button>
  )
}
