import { Prisma } from "@/generated/prisma/client"
import { isOpenForApplications } from "@/modules/applications/domain/public-event"

/** Remember a complete setup before a write can undo it. The caller holds the event lock. */
export async function preserveEventSetup(tx: Prisma.TransactionClient, eventId: string) {
  const event = await tx.event.findUnique({
    where: { id: eventId, setupCompleted: false },
    select: {
      evaluationModePending: true,
      terms: {
        where: { cancelledAt: null },
        select: { _count: { select: { rooms: true } } },
      },
    },
  })
  if (
    event &&
    isOpenForApplications({
      termCount: event.terms.length,
      termsWithoutRooms: event.terms.filter((term) => term._count.rooms === 0).length,
      evaluationModePending: event.evaluationModePending,
    })
  ) {
    await tx.event.update({ where: { id: eventId }, data: { setupCompleted: true } })
  }
}
