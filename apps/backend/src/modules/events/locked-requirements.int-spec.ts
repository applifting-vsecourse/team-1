import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { AssignmentParticipant, TermAssignments } from "@/modules/events/domain/room-assignment"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

const KIND = "CONTEXT_LOCKED_REQUIREMENTS_CHANGED"

describe("locked room assignment requirements (integration)", () => {
  let prisma: PrismaService
  let organizer: string
  let secondOrganizer: string
  let foreignOrganizer: string
  let participant: string
  let participantId: string
  let organizerId: string
  let organizationId: string
  let eventId: string
  let termId: string
  let otherTermId: string
  let roomId: string
  let targetRoomId: string
  let otherRoomId: string
  let applicationId: string
  let applicationTermId: string
  let otherApplicationTermId: string

  const name = "Jana"
  const lastName = "Přihlášená"
  const roommateName = "Soukromé přání"
  const request = (
    path: string,
    method = "GET",
    cookie = organizer,
    body?: unknown,
  ): Promise<Response> =>
    fetch(api(path), {
      method,
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  const assignments = (term = termId): string =>
    `/organizer/events/${eventId}/terms/${term}/room-assignments`
  const assignmentPath = (): string => `${assignments()}/${applicationTermId}`
  const saveWishes = (names: string[]): Promise<Response> =>
    request(
      `/participant/applications/${applicationId}/terms/${termId}/room-wishes`,
      "PUT",
      participant,
      { names },
    )
  const editAccommodation = (note: string): Promise<Response> =>
    request(`/participant/applications/${applicationId}/edit`, "PUT", participant, {
      firstName: name,
      lastName,
      birthDate: "2010-02-01",
      phone: null,
      individualAccommodation: true,
      accommodationRequest: note,
    })
  const listParticipant = async (
    cookie = organizer,
    term = termId,
    applicationTerm = applicationTermId,
  ): Promise<AssignmentParticipant | undefined> => {
    const response = await request(assignments(term), "GET", cookie)
    expect(response.status).toBe(200)
    const result = (await response.json()) as TermAssignments
    return [...result.rooms.flatMap((room) => room.participants), ...result.unassigned].find(
      (person) => person.applicationTermId === applicationTerm,
    )
  }
  const acknowledge = (
    warningId: string,
    cookie = organizer,
    term = termId,
    applicationTerm = applicationTermId,
  ): Promise<Response> =>
    request(`${assignments(term)}/acknowledge-requirements-warnings`, "POST", cookie, {
      warnings: [{ applicationTermId: applicationTerm, warningId }],
    })
  const unreadContext = (): Promise<
    { id: string; userId: string; type: string; params: unknown }[]
  > =>
    prisma.notification.findMany({
      where: { kind: KIND, applicationId, readAt: null },
      select: { id: true, userId: true, type: true, params: true },
    })

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    const [mainSession, sharedSession, foreignSession, participantSession] = await Promise.all([
      signIn("organizator@example.com", "password1"),
      signIn("organizator3@example.com", "password3"),
      signIn("organizator2@example.com", "password2"),
      signIn("ucastnik@example.com", "password4"),
    ])
    organizer = mainSession
    secondOrganizer = sharedSession
    foreignOrganizer = foreignSession
    participant = participantSession
    const organizerMember = await prisma.organizationMember.findFirstOrThrow({
      where: { user: { email: "organizator@example.com" } },
    })
    organizerId = organizerMember.userId
    organizationId = organizerMember.organizationId
    participantId = (
      await prisma.user.findUniqueOrThrow({ where: { email: "ucastnik@example.com" } })
    ).id
    const event = await prisma.event.create({
      data: { organizationId, name: "Locked requirements", publicToken: randomUUID() },
    })
    eventId = event.id
    const createTerm = (number: number): Promise<{ id: string }> =>
      prisma.term.create({
        data: {
          organizationId,
          eventId,
          number,
          startsOn: new Date("2099-07-01"),
          endsOn: new Date("2099-07-08"),
          priceCzk: 1000,
        },
      })
    const [term, other] = await Promise.all([createTerm(1), createTerm(2)])
    termId = term.id
    otherTermId = other.id
    const createRoom = (termId: string, name: string): Promise<{ id: string }> =>
      prisma.room.create({ data: { organizationId, termId, name, capacity: 2, gender: "FEMALE" } })
    const [room, target, otherRoom] = await Promise.all([
      createRoom(termId, "A"),
      createRoom(termId, "B"),
      createRoom(otherTermId, "A"),
    ])
    roomId = room.id
    targetRoomId = target.id
    otherRoomId = otherRoom.id
  })

  beforeEach(async () => {
    const application = await prisma.application.create({
      data: {
        organizationId,
        eventId,
        userId: participantId,
        accessToken: randomUUID(),
        email: "ucastnik@example.com",
        firstName: name,
        lastName,
        birthDate: new Date("2010-02-01"),
        gender: "FEMALE",
        consentAt: new Date(),
        terms: {
          create: [termId, otherTermId].map((termId) => ({
            termId,
            organizationId,
            status: "CONFIRMED",
            priceCzk: 1000,
          })),
        },
      },
      include: { terms: true },
    })
    applicationId = application.id
    applicationTermId = application.terms.find((row) => row.termId === termId)!.id
    otherApplicationTermId = application.terms.find((row) => row.termId === otherTermId)!.id
    await prisma.roomAssignment.createMany({
      data: [
        { applicationTermId, roomId, organizationId, isLocked: true },
        {
          applicationTermId: otherApplicationTermId,
          roomId: otherRoomId,
          organizationId,
          isLocked: true,
        },
      ],
    })
  })

  afterEach(async () => {
    await prisma.application.delete({ where: { id: applicationId } })
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("scopes wishes to the changed term and accommodation to every locked term; a stale acknowledgement keeps the newer warning", async () => {
    expect((await saveWishes([roommateName])).status).toBe(204)
    const first = (await listParticipant())!.requirementsWarning!
    expect(first).toMatchObject({
      roommateWishesChanged: true,
      individualAccommodationChanged: false,
    })
    expect(
      (await listParticipant(organizer, otherTermId, otherApplicationTermId))?.requirementsWarning,
    ).toBeNull()
    expect((await saveWishes([roommateName])).status).toBe(204)
    expect((await listParticipant())?.requirementsWarning).toEqual(first)

    expect((await editAccommodation("Soukromá poznámka")).status).toBe(200)
    const current = (await listParticipant())!.requirementsWarning!
    expect(current).toMatchObject({
      roommateWishesChanged: true,
      individualAccommodationChanged: true,
    })
    expect(current.id).not.toBe(first.id)
    expect((await listParticipant(secondOrganizer))?.requirementsWarning).toEqual(current)
    const other = (await listParticipant(organizer, otherTermId, otherApplicationTermId))!
    expect(other.requirementsWarning).toMatchObject({
      roommateWishesChanged: false,
      individualAccommodationChanged: true,
    })

    expect((await acknowledge(first.id)).status).toBe(204)
    expect((await listParticipant())?.requirementsWarning).toEqual(current)
    expect((await acknowledge(current.id, secondOrganizer)).status).toBe(204)
    expect((await acknowledge(current.id, secondOrganizer)).status).toBe(204)
    for (const cookie of [organizer, secondOrganizer]) {
      expect(await listParticipant(cookie)).toMatchObject({
        isLocked: true,
        requirementsWarning: null,
      })
    }
    expect(
      (await listParticipant(organizer, otherTermId, otherApplicationTermId))?.requirementsWarning,
    ).toEqual(other.requirementsWarning)
    expect((await editAccommodation("Jiná soukromá poznámka")).status).toBe(200)
    expect((await listParticipant())?.requirementsWarning).toMatchObject({
      roommateWishesChanged: false,
      individualAccommodationChanged: true,
    })
    expect((await listParticipant())?.requirementsWarning?.id).not.toBe(current.id)
  })

  it("protects acknowledgement by session, role, organization and term; bell actions cannot resolve it", async () => {
    expect((await saveWishes([roommateName])).status).toBe(204)
    const rows = await unreadContext()
    const warning = (await listParticipant())!.requirementsWarning!
    expect(rows).toHaveLength(2)
    for (const row of rows) {
      expect(row.type).toBe("REQUEST")
      expect(row.params).toMatchObject({
        eventId,
        termId,
        applicationTermId,
        warningId: warning.id,
      })
      expect(JSON.stringify(row.params)).not.toContain(roommateName)
    }
    expect((await acknowledge(warning.id, "")).status).toBe(401)
    for (const cookie of [participant, foreignOrganizer]) {
      expect((await acknowledge(warning.id, cookie)).status).toBe(403)
      expect((await request(assignments(), "GET", cookie)).status).toBe(403)
    }
    expect((await acknowledge(warning.id, organizer, otherTermId)).status).toBe(403)

    const row = rows.find((row) => row.userId === organizerId)!
    const bell = (await (await request("/notifications")).json()) as {
      id: string
      readAt: string | null
    }[]
    expect(bell.some((notice) => notice.id === row.id)).toBe(false)
    expect(await (await request("/notifications/unread-count")).json()).toMatchObject({
      count: bell.filter((notice) => notice.readAt === null).length,
    })
    expect((await request(`/notifications/${row.id}/read`, "POST")).status).toBe(404)
    expect((await request("/notifications/read-all", "POST")).status).toBe(204)
    expect((await unreadContext()).map(({ id }) => id).sort()).toEqual(
      rows.map(({ id }) => id).sort(),
    )
  })

  it.each(["move", "remove", "unlock"])("clears the warning after %s", async (action) => {
    expect((await saveWishes([roommateName])).status).toBe(204)
    const warning = (await listParticipant())?.requirementsWarning
    expect(warning).toBeTruthy()

    expect(
      (await request(assignmentPath(), "PUT", organizer, { roomId, confirmLocked: true })).status,
    ).toBe(204)
    expect((await listParticipant())?.requirementsWarning).toEqual(warning)

    const result = await (action === "move"
      ? request(assignmentPath(), "PUT", organizer, { roomId: targetRoomId, confirmLocked: true })
      : action === "remove"
        ? request(assignmentPath(), "DELETE", organizer, { confirmLocked: true })
        : request(`${assignmentPath()}/lock`, "PUT", organizer, { roomId, isLocked: false }))
    expect(result.status).toBe(204)
    expect(await unreadContext()).toEqual([])
    expect(await listParticipant(secondOrganizer)).toMatchObject({
      isLocked: action === "move",
      requirementsWarning: null,
    })

    expect((await saveWishes(["Další přání"])).status).toBe(204)
    const next = (await listParticipant())?.requirementsWarning
    if (action === "move") {
      expect(next).toMatchObject({ roommateWishesChanged: true })
      expect(next?.id).not.toBe(warning?.id)
    } else {
      expect(next).toBeNull()
    }
  })
})
