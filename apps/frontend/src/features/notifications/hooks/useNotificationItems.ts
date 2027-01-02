import { useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import type { NotificationFeed } from "@/components/organisms/NotificationPanel"
import { currentLanguage } from "@/i18n"
import { applicationKeys, participantKeys } from "@/lib/queryKeys"

import type { AppNotification } from "@/features/notifications/api/notifications"
import { useMarkRead } from "@/features/notifications/hooks/use-notifications"
import { composeNotification } from "@/features/notifications/lib/compose"

const additionalPrefix = "change-request:"

export function useNotificationItems({
  notifications,
  additionalFeed,
  area,
  onClose,
}: {
  notifications: AppNotification[]
  additionalFeed?: NotificationFeed
  area: "participant" | "organizer"
  onClose: () => void
}) {
  const { t } = useTranslation("notifications")
  const navigate = useNavigate()
  const client = useQueryClient()
  const { markRead, markAllRead } = useMarkRead()
  const language = currentLanguage()
  const rows = notifications.map((notification) => ({
    id: notification.id,
    createdAt: notification.createdAt,
    isUnread: notification.readAt === null,
    ...composeNotification(notification, t, language),
  }))
  const items = [
    ...rows,
    ...(additionalFeed?.items ?? []).map((item) => ({
      ...item,
      id: `${additionalPrefix}${item.id}`,
    })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const open = (id: string) => {
    if (id.startsWith(additionalPrefix)) {
      const item = additionalFeed?.items.find(
        (candidate) => candidate.id === id.slice(additionalPrefix.length),
      )
      if (!item) return
      if (item.isUnread) additionalFeed?.onMarkRead(item.id)
      onClose()
      void navigate({
        to: ROUTES.participant.application,
        params: { applicationId: item.applicationId },
      })
      return
    }
    const notification = notifications.find((candidate) => candidate.id === id)
    if (!notification) return
    if (notification.readAt === null) markRead.mutate(id)
    onClose()
    const { kind, params, applicationId } = notification
    if (kind === "EMAIL_DELIVERY_ISSUE" && params.eventId) {
      void navigate({
        to: ROUTES.organizer.eventEmailDeliveryIssues,
        params: { eventId: params.eventId },
      })
      return
    }
    if (kind === "BOARD_POST_PUBLISHED" && params.postId) {
      void navigate({ to: ROUTES.participant.boardPost, params: { postId: params.postId } })
      return
    }
    if (!applicationId) return
    if (kind === "TRANSPORT_REMOVED" && params.termId) {
      // Invalidation would keep the deleted option selectable during a refetch or after a failure.
      void client.resetQueries({ queryKey: applicationKeys.transport(applicationId), exact: true })
      void client.resetQueries({
        queryKey: participantKeys.application(applicationId),
        exact: true,
      })
      void navigate({
        to: ROUTES.participant.applicationTransport,
        params: { applicationId },
        hash: `transport-${params.termId}`,
      })
      return
    }
    if (area === "organizer") {
      // An older notification may not carry the event: the events list is the fallback.
      if (!params.eventId) {
        void navigate({ to: ROUTES.organizer.events })
        return
      }
      void navigate({
        to: ROUTES.organizer.application,
        params: { eventId: params.eventId, applicationId },
      })
      return
    }
    void navigate({ to: ROUTES.participant.application, params: { applicationId } })
  }

  return {
    items,
    open,
    markAllRead: () => {
      markAllRead.mutate()
      additionalFeed?.onMarkAllRead()
    },
  }
}
