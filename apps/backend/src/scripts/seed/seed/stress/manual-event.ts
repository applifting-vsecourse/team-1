import { Prisma } from "@/generated/prisma/client"
import { computeAvailablePlaces } from "@/modules/applications/domain/capacity"
import { buildEvent, StressApplicant, StressTerm } from "./builder"
import { StressContext, VOLUME } from "./context"
import { ALLERGY_TEXTS, exactly, personName, PHONES } from "./texts"

/**
 * Event in the manual evaluation mode: hundreds of applications wait in the "K vyhodnocení" queue,
 * part of them the organizer has already decided (confirmed within free beds, waitlisted), plus
 * pending requests for a change and for a withdrawal ("odhláška") of participants with accounts.
 */
export async function seedManualEvent(ctx: StressContext): Promise<void> {
  const { prisma, rng } = ctx
  const terms: StressTerm[] = Array.from({ length: VOLUME.manualEventTerms }, (_, i) => ({
    name: `Ruční turnus ${i + 1}`,
    startsOn: `2028-0${1 + (i % 9)}-${String(5 + (i % 15)).padStart(2, "0")}`,
    endsOn: `2028-0${1 + (i % 9)}-${String(11 + (i % 15)).padStart(2, "0")}`,
    priceCzk: 3000 + (i % 5) * 700,
    rooms: [
      { name: "Dámský 1", capacity: 6, gender: "FEMALE" },
      { name: "Pánský 1", capacity: 6, gender: "MALE" },
      { name: "Dámský 2", capacity: 4, gender: "FEMALE" },
      { name: "Pánský 2", capacity: 4, gender: "MALE" },
    ],
  }))

  const applicants: StressApplicant[] = []
  for (let i = 0; i < VOLUME.manualEventApplications; i++) {
    // The first applications belong to the participant account and carry its change requests.
    const requester = i < VOLUME.pendingChangeRequests ? ctx.participant : undefined
    const picks = new Set<number>([rng.int(0, terms.length - 1)])
    if (requester || rng.chance(0.4)) picks.add(rng.int(0, terms.length - 1))
    applicants.push({
      ...personName(rng, i + 500),
      birthDate: `${1990 + (i % 20)}-0${1 + (i % 9)}-1${i % 9}`,
      gender: i % 2 === 0 ? "FEMALE" : "MALE",
      email: requester ? requester.email : `stress-m${i}@example.com`,
      userId: requester?.id,
      phone: PHONES[i % PHONES.length],
      allergies: ALLERGY_TEXTS[i % ALLERGY_TEXTS.length],
      termIndexes: [...picks],
    })
  }

  const built = await buildEvent(prisma, {
    organizationId: ctx.organizationId,
    recordedById: ctx.organizer.id,
    publicToken: "stress-rucni-vyhodnocovani",
    name: "Ruční vyhodnocování – fronta K vyhodnocení",
    description: exactly("Akce v ručním režimu vyhodnocování. ", 400),
    location: "Praha",
    evaluationMode: "MANUAL",
    contactEmail: "kontakt@example.com",
    cancellationStartsOn: "2028-01-01",
    terms,
    applicants,
    arrival: { first: new Date(Date.now() - 2 * 86_400_000), intervalMs: 120_000 },
  })

  // Organizer decisions on part of the queue, in arrival order and within the free beds.
  const rows = await prisma.applicationTerm.findMany({
    where: { application: { eventId: built.eventId } },
    include: { application: { select: { gender: true, number: true } } },
    orderBy: { application: { number: "asc" } },
  })
  const confirmedByTerm = new Map<string, ("FEMALE" | "MALE")[]>(
    built.termIds.map((id) => [id, []]),
  )
  const roomsOf = (
    termId: string,
  ): { capacity: number; extraBeds: number; gender: "FEMALE" | "MALE" | null }[] =>
    terms[built.termIds.indexOf(termId)].rooms.map((r) => ({
      capacity: r.capacity,
      extraBeds: 0,
      gender: r.gender,
    }))
  const confirmIds: string[] = []
  const waitlistIds: string[] = []
  const changes: Prisma.ApplicationTermStatusChangeCreateManyInput[] = []
  for (const row of rows) {
    const roll = rng.next()
    const gender = row.application.gender
    if (roll < 0.15) {
      const free = computeAvailablePlaces(roomsOf(row.termId), confirmedByTerm.get(row.termId)!)
      if (free[gender] > 0) {
        confirmedByTerm.get(row.termId)!.push(gender)
        confirmIds.push(row.id)
        changes.push({
          organizationId: ctx.organizationId,
          applicationTermId: row.id,
          fromStatus: "TO_EVALUATE",
          toStatus: "CONFIRMED",
          changedById: ctx.organizer.id,
        })
        continue
      }
    }
    if (roll > 0.8) {
      waitlistIds.push(row.id)
      changes.push({
        organizationId: ctx.organizationId,
        applicationTermId: row.id,
        fromStatus: "TO_EVALUATE",
        toStatus: "WAITLISTED",
        changedById: ctx.organizer.id,
      })
    }
  }
  await prisma.applicationTerm.updateMany({
    where: { id: { in: confirmIds } },
    data: { status: "CONFIRMED" },
  })
  await prisma.applicationTerm.updateMany({
    where: { id: { in: waitlistIds } },
    data: { status: "WAITLISTED" },
  })
  await prisma.applicationTermStatusChange.createMany({ data: changes })

  // Requests waiting for the organizer (and a few rejected): a term change, a withdrawal
  // ("odhláška") or a new health note.
  const reqApps = await prisma.application.findMany({
    where: { eventId: built.eventId, userId: ctx.participant.id },
    include: { terms: true },
    orderBy: { number: "asc" },
  })
  const requests: Prisma.ChangeRequestCreateManyInput[] = reqApps.map((app, k) => {
    const current = app.terms.map((t) => t.termId)
    const status = k % 8 === 7 ? "REJECTED" : "PENDING"
    const base = {
      organizationId: ctx.organizationId,
      eventId: built.eventId,
      applicationId: app.id,
      applicantId: ctx.participant.id,
      status,
      reviewedById: status === "PENDING" ? null : ctx.organizer.id,
      reviewedAt: status === "PENDING" ? null : new Date(),
      rejectionReason: status === "REJECTED" ? "Zamítnuto (stres test)." : null,
    } as const
    if (k % 6 === 5) {
      return {
        ...base,
        currentTermIds: [],
        requestedTermIds: [],
        kind: "HEALTH",
        healthNote: exactly("Nové zdravotní omezení. ", 500),
      }
    }
    const added = built.termIds.find((id) => !current.includes(id))!
    const requestedTermIds = k % 3 === 0 ? current.slice(1) : [current[0], added]
    return { ...base, currentTermIds: current, requestedTermIds, kind: "TERMS" }
  })
  await prisma.changeRequest.createMany({ data: requests })
}
