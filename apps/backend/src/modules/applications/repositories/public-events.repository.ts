import { PrismaService } from "@/core/prisma/prisma.service"
import { PublicEvent } from "@/modules/applications/domain/public-event"
import { Injectable } from "@nestjs/common"

const isoDate = (date: Date): string => date.toISOString().slice(0, 10)

@Injectable()
export class PublicEventsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByPublicToken(publicToken: string): Promise<{
    event: PublicEvent
    termsWithoutRooms: number
    evaluationModePending: boolean
  } | null> {
    const event = await this.prisma.event.findUnique({
      where: { publicToken },
      include: {
        terms: {
          where: { cancelledAt: null },
          orderBy: [{ startsOn: "asc" }, { endsOn: "asc" }, { id: "asc" }],
          include: { _count: { select: { rooms: true } } },
        },
      },
    })
    if (!event) return null

    return {
      termsWithoutRooms: event.terms.filter((term) => term._count.rooms === 0).length,
      evaluationModePending: event.evaluationModePending,
      event: {
        registrationLaunchedAt: event.registrationLaunchedAt,
        scheduledRegistrationAt: event.scheduledRegistrationAt,
        registrationScheduleChanged: event.registrationScheduleChanged,
        registrationPaused: event.registrationPausedAt !== null,
        name: event.name,
        description: event.description,
        location: event.location,
        terms: event.terms.map((term) => ({
          id: term.id,
          name: term.name,
          startsOn: isoDate(term.startsOn),
          endsOn: isoDate(term.endsOn),
          priceCzk: term.priceCzk,
        })),
      },
    }
  }
}
