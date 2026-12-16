import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import {
  MODULE_SECTIONS,
  ModuleSection,
  SectionMarker,
  SectionMember,
} from "@/modules/events/domain/module-sections"
import { Injectable } from "@nestjs/common"

const kind = "CONTEXT_SECTION_ENABLED"

// The same notification survives a module being switched off and on. Its primary key makes
// repeated activations idempotent and bounds the history to one row per user, event and section.
function marker(
  eventId: string,
  userId: string,
  section: ModuleSection,
): Prisma.NotificationCreateManyInput & { id: string } {
  return {
    id: `section:${eventId}:${userId}:${section}`,
    userId,
    kind,
    type: "STATUS_CHANGED",
    params: { eventId, section },
  }
}

@Injectable()
export class SectionNotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMembers(tx: Transaction, organizationId: string): Promise<SectionMember[]> {
    const members = await prismaTransaction(tx).organizationMember.findMany({
      where: { organizationId },
      select: { user: { select: { id: true, accountType: true } } },
    })
    return members.map(({ user }) => user)
  }

  async insertMarkers(tx: Transaction, eventId: string, markers: SectionMarker[]): Promise<void> {
    await prismaTransaction(tx).notification.createMany({
      data: markers.map(({ userId, section }) => marker(eventId, userId, section)),
      skipDuplicates: true,
    })
  }

  async history(eventId: string, userId: string): Promise<Map<ModuleSection, Date | null>> {
    const sections = new Map(
      MODULE_SECTIONS.map((section) => [marker(eventId, userId, section).id, section]),
    )
    const rows = await this.prisma.notification.findMany({
      where: { userId, kind, id: { in: [...sections.keys()] } },
      select: { id: true, readAt: true },
    })
    const visits = new Map<ModuleSection, Date | null>()
    for (const { id, readAt } of rows) {
      const section = sections.get(id)
      if (section) visits.set(section, readAt)
    }
    return visits
  }

  async markRead(
    tx: Transaction,
    eventId: string,
    userId: string,
    section: ModuleSection,
  ): Promise<void> {
    const data = marker(eventId, userId, section)
    const readAt = new Date()
    await prismaTransaction(tx).notification.upsert({
      where: { id: data.id },
      create: { ...data, readAt },
      update: { readAt },
    })
  }

  async removeForEvent(tx: Transaction, eventId: string): Promise<void> {
    await prismaTransaction(tx).notification.deleteMany({
      where: { kind, params: { path: ["eventId"], equals: eventId } },
    })
  }
}
