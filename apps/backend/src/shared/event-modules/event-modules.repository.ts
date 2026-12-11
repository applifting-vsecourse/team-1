import { PrismaService } from "@/core/prisma/prisma.service"
import { EventModule } from "@/modules/events/domain/event-modules"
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
