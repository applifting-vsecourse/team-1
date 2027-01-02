import { Notification, NotificationKind } from "@/modules/notifications/domain/notification"
import { NotificationsRepository } from "@/modules/notifications/repositories/notifications.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"

const excludedKinds = (supportsTransportRemoved: boolean): NotificationKind[] =>
  supportsTransportRemoved ? [] : ["TRANSPORT_REMOVED"]

/** What the signed-in user reads and marks; the owner always comes from the session. */
@Injectable()
export class NotificationsService {
  constructor(private readonly repository: NotificationsRepository) {}

  list(user: Identity, supportsTransportRemoved: boolean): Promise<Notification[]> {
    return this.repository.listForUser(user.id, excludedKinds(supportsTransportRemoved))
  }

  unreadCount(user: Identity, supportsTransportRemoved: boolean): Promise<number> {
    return this.repository.countUnread(user.id, excludedKinds(supportsTransportRemoved))
  }

  /** Somebody else's notification looks the same as one that does not exist: 404, no content. */
  async markRead(user: Identity, id: string): Promise<void> {
    if (!(await this.repository.markRead(user.id, id)))
      throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
  }

  markAllRead(user: Identity, supportsTransportRemoved: boolean): Promise<void> {
    return this.repository.markAllRead(user.id, excludedKinds(supportsTransportRemoved))
  }
}
