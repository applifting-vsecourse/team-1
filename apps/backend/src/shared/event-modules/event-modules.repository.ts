import { PrismaService } from "@/core/prisma/prisma.service"
import { EventModule } from "@/modules/events/domain/event-modules"
import { Identity } from "@/shared/auth/domain/identity"
import { Injectable } from "@nestjs/common"

const COLUMN = {
  payments: "paymentsEnabled",
  documentsLogistics: "documentsLogisticsEnabled",
  economics: "economicsEnabled",
} as const satisfies Record<EventModule, string>

@Injectable()
export class EventModulesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** `null` when the event does not exist. */
  async isEnabled(eventId: string, module: EventModule): Promise<boolean | null> {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { paymentsEnabled: true, documentsLogisticsEnabled: true, economicsEnabled: true },
    })
    return event ? event[COLUMN[module]] : null
  }

  /**
   * Whether the user belongs to the event: an organizer through the organization, a participant
   * through an application of their own.
   */
  async isRelatedTo(eventId: string, user: Identity): Promise<boolean> {
    if (user.accountType === "ORGANIZER") {
      return (
        (await this.prisma.event.count({
          where: { id: eventId, organization: { members: { some: { userId: user.id } } } },
        })) > 0
      )
    }
    return (await this.prisma.application.count({ where: { eventId, userId: user.id } })) > 0
  }

  async findEventIdOfApplication(applicationId: string): Promise<string | null> {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      select: { eventId: true },
    })
    return application?.eventId ?? null
  }

  async findEventIdOfPost(postId: string): Promise<string | null> {
    const post = await this.prisma.eventPost.findUnique({
      where: { id: postId },
      select: { eventId: true },
    })
    return post?.eventId ?? null
  }
}
