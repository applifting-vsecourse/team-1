import { randomUUID } from "node:crypto"
import { Prisma } from "@/generated/prisma/client"
import { isoDay } from "@/modules/notifications/domain/notification"
import { BIG } from "./big-event"
import { BuiltEvent, day } from "./builder"
import { StressContext, VOLUME } from "./context"
import { exactly, fit, LIMITS } from "./texts"

/** Assigns the confirmed participants of the big-rooms term to rooms, with rule violations on purpose. */
export async function assignRooms(ctx: StressContext, built: BuiltEvent): Promise<void> {
  const { prisma } = ctx
  const termId = built.termIds[BIG.bigRooms]
  const rooms = await prisma.room.findMany({ where: { termId }, orderBy: { createdAt: "asc" } })
  const confirmed = await prisma.applicationTerm.findMany({
    where: { termId, status: "CONFIRMED" },
    include: { application: { select: { gender: true, number: true } } },
    orderBy: { application: { number: "asc" } },
  })

  const used = new Map<string, number>()
  const rows: Prisma.RoomAssignmentCreateManyInput[] = []
  const warnings: { kind: "OVERCROWDED" | "MIXED_GENDER"; roomId: string }[] = []
  const beds = (r: (typeof rooms)[number]): number => r.capacity + r.extraBeds
  let mixedDone = 0
  let overDone = false
  let overRoom: (typeof rooms)[number] | null = null
  let overLeft = 0

  for (const [i, applicationTerm] of confirmed.entries()) {
    if (i % 8 === 7) continue // confirmed without a bed (US-37 warning)
    const gender = applicationTerm.application.gender
    let room = rooms.find(
      (r) => (r.individual || r.gender === gender) && (used.get(r.id) ?? 0) < beds(r),
    )
    // Rule violations on purpose: a man in the first women's room, the first small room overcrowded.
    if (mixedDone < 3 && gender === "MALE") {
      const women = rooms.find((r) => r.gender === "FEMALE" && !r.individual)
      if (women) {
        room = women
        mixedDone++
        warnings.push({ kind: "MIXED_GENDER", roomId: women.id })
      }
    } else if (!overDone && i > 40) {
      const small = rooms.find((r) => r.gender === gender && !r.individual && beds(r) <= 3)
      if (small) {
        room = small
        overRoom = small
        overLeft = beds(small) + 2
        overDone = true
        warnings.push({ kind: "OVERCROWDED", roomId: small.id })
      }
    } else if (overRoom && overLeft > 0 && overRoom.gender === gender) {
      // Keep filling the same room past its beds.
      room = overRoom
    }
    if (overRoom && room === overRoom) overLeft--
    if (!room) continue
    used.set(room.id, (used.get(room.id) ?? 0) + 1)
    rows.push({
      organizationId: ctx.organizationId,
      applicationTermId: applicationTerm.id,
      roomId: room.id,
    })
  }
  await prisma.roomAssignment.createMany({ data: rows })
  const unique = [...new Map(warnings.map((w) => [`${w.kind}:${w.roomId}`, w])).values()]
  if (unique.length > 0) {
    await prisma.roomWarningAcknowledgement.createMany({
      data: unique.slice(0, 2).map((w) => ({
        organizationId: ctx.organizationId,
        termId,
        kind: w.kind,
        roomId: w.roomId,
        note: "Vědomě potvrzeno (stres test).",
        acknowledgedByName: ctx.organizer.name,
      })),
    })
  }
}

/** Transports with hundreds of participants and a program of dozens of blocks in every term. */
export async function seedLogistics(ctx: StressContext, built: BuiltEvent): Promise<void> {
  const { prisma } = ctx
  const orgId = ctx.organizationId
  const terms = await prisma.term.findMany({
    where: { eventId: built.eventId },
    orderBy: { number: "asc" },
  })

  const transportRows: Prisma.TransportCreateManyInput[] = []
  const transportIds = new Map<string, string[]>()
  for (const term of terms) {
    const ids = [randomUUID(), randomUUID(), randomUUID()]
    transportIds.set(term.id, ids)
    const last = term.endsOn
    const dep = new Date(term.startsOn.getTime() + 8 * 3_600_000)
    transportRows.push(
      {
        id: ids[0],
        organizationId: orgId,
        termId: term.id,
        kind: "SCHEDULED",
        name: fit(
          exactly("Autobus Praha – Velká louka, nástup Florenc ", 100),
          LIMITS.transportName,
        ),
        departurePlace: exactly("Autobusové nádraží Praha Florenc, stanoviště číslo 7 ", 200),
        departureAt: dep < last ? dep : last,
        instructions: exactly("Sraz 30 minut před odjezdem, zavazadla do podběhu. ", 2000),
      },
      {
        id: ids[1],
        organizationId: orgId,
        termId: term.id,
        kind: "SCHEDULED",
        name: "Společná jízda Brno",
        departurePlace: "Brno, hlavní nádraží",
        departureAt: dep < last ? dep : last,
      },
      {
        id: ids[2],
        organizationId: orgId,
        termId: term.id,
        kind: "OWN",
        name: "",
        instructions: "Parkování u hlavní brány.",
      },
    )
  }
  await prisma.transport.createMany({ data: transportRows })
  // Participants of the busy terms ride the first bus (hundreds in one connection).
  const busy = [BIG.bigRooms, BIG.hot, BIG.past + 3].map((i) => built.termIds[i]).filter(Boolean)
  for (const termId of busy) {
    const ids = transportIds.get(termId)!
    const confirmed = await prisma.applicationTerm.findMany({
      where: { termId, status: "CONFIRMED" },
      select: { id: true },
      orderBy: { id: "asc" },
    })
    const half = Math.ceil(confirmed.length * 0.75)
    await prisma.applicationTerm.updateMany({
      where: { id: { in: confirmed.slice(0, half).map((c) => c.id) } },
      data: { transportId: ids[0] },
    })
    await prisma.applicationTerm.updateMany({
      where: { id: { in: confirmed.slice(half, half + 8).map((c) => c.id) } },
      data: { transportId: ids[2] },
    })
  }

  const blocks: Prisma.ProgramBlockCreateManyInput[] = []
  for (const term of terms) {
    const days = Math.max(
      1,
      Math.round((term.endsOn.getTime() - term.startsOn.getTime()) / 86_400_000) + 1,
    )
    for (let b = 0; b < VOLUME.programBlocksPerTerm; b++) {
      const dayOffset = b % Math.min(days, 7)
      const hour = 7 + ((b * 7) % 14)
      const date = new Date(term.startsOn.getTime() + dayOffset * 86_400_000)
      blocks.push({
        organizationId: orgId,
        termId: term.id,
        date: day(isoDay(date)),
        startTime: `${String(hour).padStart(2, "0")}:00`,
        endTime: `${String(hour).padStart(2, "0")}:45`,
        name:
          b % 9 === 0
            ? exactly(`Blok programu ${b + 1} s dlouhým názvem `, LIMITS.programName)
            : `Blok programu ${b + 1}`,
        place:
          b % 5 === 0 ? exactly("Velká jídelna u hlavní budovy ", LIMITS.programPlace) : "Hřiště",
        description:
          b % 7 === 0
            ? exactly("Podrobný popis bloku programu. ", LIMITS.programDescription)
            : null,
      })
    }
  }
  for (let i = 0; i < blocks.length; i += 1000) {
    await prisma.programBlock.createMany({ data: blocks.slice(i, i + 1000) })
  }
}

/** Long history of one application, a pile of unread notifications and the last opened event. */
export async function seedHistoryAndNotifications(
  ctx: StressContext,
  built: BuiltEvent,
): Promise<void> {
  const { prisma } = ctx
  const apps = await prisma.application.findMany({
    where: { eventId: built.eventId, userId: ctx.participant.id },
    orderBy: { number: "asc" },
    include: { terms: { include: { term: true }, orderBy: { id: "asc" } } },
  })
  const historyApp =
    apps.find((a) => a.terms.some((t) => t.status === "CONFIRMED" || t.status === "WAITLISTED")) ??
    apps[0]
  if (historyApp) {
    const edits: Prisma.ApplicationEditCreateManyInput[] = Array.from(
      { length: VOLUME.historyChanges },
      (_, k) => ({
        organizationId: ctx.organizationId,
        applicationId: historyApp.id,
        changedById: ctx.participant.id,
        authorName: ctx.participant.name,
        changedFields: ["phone", "accommodationRequest"],
        before: {
          phone: `+420 777 000 ${100 + k}`,
          accommodationRequest: k === 0 ? null : exactly("Dlouhá poznámka. ", 300),
        },
        after: {
          phone: `+420 777 000 ${101 + k}`,
          accommodationRequest: exactly("Dlouhá poznámka. ", 300),
        },
        createdAt: new Date(Date.now() - (VOLUME.historyChanges - k) * 3_600_000),
      }),
    )
    await prisma.applicationEdit.createMany({ data: edits })

    const target = historyApp.terms.find(
      (t) => t.status === "CONFIRMED" || t.status === "WAITLISTED",
    )
    if (target) {
      // A chain of status changes ending in the current status (organizer decisions flip it back and forth).
      let current = target.status as "CONFIRMED" | "WAITLISTED"
      const changes: Prisma.ApplicationTermStatusChangeCreateManyInput[] = []
      for (let k = 0; k < VOLUME.historyChanges; k++) {
        const previous = current === "CONFIRMED" ? "WAITLISTED" : "CONFIRMED"
        changes.push({
          organizationId: ctx.organizationId,
          applicationTermId: target.id,
          fromStatus: previous,
          toStatus: current,
          changedById: k % 3 === 0 ? null : ctx.organizer.id,
          createdAt: new Date(Date.now() - (k + 1) * 2 * 3_600_000),
        })
        current = previous
      }
      await prisma.applicationTermStatusChange.createMany({ data: changes })
    }
  }

  // Notifications: unread for the participant (status / payment) and for the organizer (requests, edits).
  const kinds = [
    { type: "STATUS_CHANGED" as const, kind: "CONFIRMED" },
    { type: "STATUS_CHANGED" as const, kind: "WAITLISTED" },
    { type: "PAYMENT" as const, kind: "PAYMENT_RECORDED" },
    { type: "STATUS_CHANGED" as const, kind: "CONFIRMED_FROM_WAITLIST" },
  ]
  const rows: Prisma.NotificationCreateManyInput[] = []
  for (let k = 0; k < VOLUME.unreadNotifications; k++) {
    const app = apps[k % Math.max(1, apps.length)]
    if (!app) break
    const term = app.terms[0]
    const kind = kinds[k % kinds.length]
    rows.push({
      userId: ctx.participant.id,
      applicationId: app.id,
      type: kind.type,
      kind: kind.kind,
      params: {
        eventName: "Velká akce (stres test)",
        participantName: `${app.firstName} ${app.lastName}`,
        eventId: built.eventId,
        termStartsOn: term ? isoDay(term.term.startsOn) : undefined,
        termEndsOn: term ? isoDay(term.term.endsOn) : undefined,
        fromStatus: "WAITLISTED",
        toStatus: "CONFIRMED",
        amountCzk: 1000 + k,
        owedCzk: 3000,
      },
      createdAt: new Date(Date.now() - k * 60_000),
      readAt: k % 10 === 9 ? new Date() : null,
    })
    rows.push({
      userId: ctx.organizer.id,
      applicationId: app.id,
      type: "REQUEST",
      kind: "APPLICATION_EDITED",
      params: {
        eventName: "Velká akce (stres test)",
        participantName: `${app.firstName} ${app.lastName}`,
        eventId: built.eventId,
      },
      createdAt: new Date(Date.now() - k * 90_000),
      readAt: null,
    })
  }
  await prisma.notification.createMany({ data: rows })

  await prisma.lastOpenedEvent.create({
    data: { userId: ctx.organizer.id, eventId: built.eventId },
  })
}
