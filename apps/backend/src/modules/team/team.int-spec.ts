import { PrismaService } from "@/core/prisma/prisma.service"
import { TermCapacity } from "@/modules/applications/domain/event-capacity"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type TeamResponse = {
  terms: { id: string }[]
  members: {
    id: string
    name: string
    terms: { teamMemberTermId: string; termId: string; roomId: string | null }[]
  }[]
}

describe("organizing team (integration)", () => {
  let prisma: PrismaService
  let eventId: string
  let termIds: string[]
  let cookie: string
  let femaleRoomId: string

  const request = (path: string, method = "GET", body?: unknown, session = cookie) =>
    fetch(api(`/organizer/events/${eventId}${path}`), {
      method,
      headers: { Cookie: session, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  const member = (overrides: object = {}) => ({
    name: "Jana Nováková",
    function: "Zdravotnice",
    email: "jana@example.cz",
    gender: "FEMALE",
    termIds: [termIds[0]],
    ...overrides,
  })
  const team = async (): Promise<TeamResponse> => (await request("/team")).json()
  const addMember = async (overrides: object = {}) => {
    const response = await request("/team", "POST", member(overrides))
    expect(response.status).toBe(201)
    return (await response.json()) as TeamResponse["members"][number]
  }
  const freeFemale = async (): Promise<number> => {
    const capacity = (await (await request("/capacity")).json()) as TermCapacity[]
    return capacity.find((term) => term.termId === termIds[0])!.freePlaces.FEMALE
  }
  const bed = (stayId: string, body: object, termId = termIds[0]) =>
    request(`/team/terms/${termId}/stays/${stayId}/bed`, "PUT", body)

  beforeAll(async () => {
    prisma = await connectTestPrisma()
  })
  beforeEach(async () => {
    await resetAndSeed(prisma)
    const event = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-letni-kemp-2027" },
    })
    eventId = event.id
    termIds = (
      await prisma.term.findMany({ where: { eventId }, orderBy: { startsOn: "asc" } })
    ).map((term) => term.id)
    await prisma.room.deleteMany({ where: { term: { eventId } } })
    const room = await prisma.room.create({
      data: {
        termId: termIds[0],
        organizationId: event.organizationId,
        name: "101",
        gender: "FEMALE",
        capacity: 100,
      },
    })
    femaleRoomId = room.id
    cookie = await signIn("organizator@example.com", "password1")
  })
  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("requires an organizer of the event's organization", async () => {
    expect((await request("/team", "GET", undefined, "")).status).toBe(401)
    const foreign = await signIn("organizator2@example.com", "password2")
    expect((await request("/team", "GET", undefined, foreign)).status).toBe(403)
    expect((await request("/team", "POST", member(), foreign)).status).toBe(403)
    const added = await addMember()
    expect((await request(`/team/${added.id}`, "DELETE", undefined, foreign)).status).toBe(403)
    const stay = added.terms[0]!.teamMemberTermId
    expect(
      (
        await request(
          `/team/terms/${termIds[0]}/stays/${stay}/bed`,
          "PUT",
          { roomId: femaleRoomId },
          foreign,
        )
      ).status,
    ).toBe(403)
  })

  it("adds, lists, edits and removes a member without touching the applications", async () => {
    const applications = await prisma.application.count({ where: { eventId } })
    const payments = await prisma.payment.count()
    const added = await addMember({ phone: "+420 777 123 456", email: "" })
    expect((await team()).members.map(({ name }) => name)).toEqual(["Jana Nováková"])

    const edited = await request(
      `/team/${added.id}`,
      "PATCH",
      member({ name: "Jana Novotná", termIds: termIds }),
    )
    expect(edited.status).toBe(200)
    expect(((await edited.json()) as { terms: unknown[] }).terms).toHaveLength(2)
    expect((await request(`/team/${added.id}`, "DELETE")).status).toBe(204)
    expect((await team()).members).toEqual([])
    expect(await prisma.application.count({ where: { eventId } })).toBe(applications)
    expect(await prisma.payment.count()).toBe(payments)
  })

  it.each([
    [{ name: " " }, "TEAM_MEMBER_NAME_REQUIRED"],
    [{ function: "" }, "TEAM_MEMBER_FUNCTION_REQUIRED"],
    [{ email: "", phone: "" }, "TEAM_MEMBER_CONTACT_REQUIRED"],
    [{ termIds: [] }, "TEAM_MEMBER_TERM_REQUIRED"],
    [{ termIds: ["nope"] }, "TEAM_MEMBER_TERM_NOT_IN_EVENT"],
    [{ mealOptionIds: ["nope"] }, "TEAM_MEMBER_MEAL_OPTION_INVALID"],
  ])("refuses %j with %s", async (overrides, code) => {
    const response = await request("/team", "POST", member(overrides))
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code })
    expect((await team()).members).toEqual([])
  })

  it("takes a free bed only once the member is assigned, not by joining a term", async () => {
    const before = await freeFemale()
    const added = await addMember()
    expect(await freeFemale()).toBe(before)

    const stay = added.terms[0]!.teamMemberTermId
    expect((await bed(stay, { roomId: femaleRoomId })).status).toBe(204)
    expect(await freeFemale()).toBe(before - 1)
    expect((await team()).members[0]!.terms[0]!.roomId).toBe(femaleRoomId)

    expect((await bed(stay, { roomId: null })).status).toBe(204)
    expect(await freeFemale()).toBe(before)
  })

  it("frees the bed when the member is removed or leaves the term", async () => {
    const before = await freeFemale()
    const added = await addMember()
    await bed(added.terms[0]!.teamMemberTermId, { roomId: femaleRoomId })
    expect(await freeFemale()).toBe(before - 1)
    await request(`/team/${added.id}`, "PATCH", member({ termIds: [termIds[1]] }))
    expect(await freeFemale()).toBe(before)

    const second = await addMember({ name: "Eva" })
    await bed(second.terms[0]!.teamMemberTermId, { roomId: femaleRoomId })
    await request(`/team/${second.id}`, "DELETE")
    expect(await freeFemale()).toBe(before)
  })

  it("asks to confirm a bed that exceeds the capacity and then moves nobody", async () => {
    const free = await freeFemale()
    await prisma.room.update({ where: { id: femaleRoomId }, data: { capacity: 100 - free } })
    expect(await freeFemale()).toBe(0)
    const confirmedBefore = await prisma.applicationTerm.count({
      where: { termId: termIds[0], status: "CONFIRMED" },
    })

    const added = await addMember()
    const stay = added.terms[0]!.teamMemberTermId
    const refused = await bed(stay, { roomId: femaleRoomId })
    expect(refused.status).toBe(409)
    expect(await refused.json()).toMatchObject({ code: "TEAM_BED_OVER_CAPACITY" })
    expect(await freeFemale()).toBe(0)

    expect((await bed(stay, { roomId: femaleRoomId, confirmOverCapacity: true })).status).toBe(204)
    expect(await freeFemale()).toBe(-1)
    expect(
      await prisma.applicationTerm.count({ where: { termId: termIds[0], status: "CONFIRMED" } }),
    ).toBe(confirmedBefore)
  })

  it("does not confirm a waitlisted applicant when a member's bed is freed", async () => {
    const waitlisted = await prisma.applicationTerm.count({
      where: { termId: termIds[0], status: "WAITLISTED" },
    })
    const added = await addMember()
    const stay = added.terms[0]!.teamMemberTermId
    await bed(stay, { roomId: femaleRoomId })
    await bed(stay, { roomId: null })
    await request(`/team/${added.id}`, "DELETE")
    expect(
      await prisma.applicationTerm.count({ where: { termId: termIds[0], status: "WAITLISTED" } }),
    ).toBe(waitlisted)
  })

  it("keeps the room a team member sleeps in from being deleted silently", async () => {
    const added = await addMember()
    await bed(added.terms[0]!.teamMemberTermId, { roomId: femaleRoomId })
    const response = await fetch(
      api(`/organizer/events/${eventId}/terms/${termIds[0]}/rooms/${femaleRoomId}`),
      {
        method: "DELETE",
        headers: { Cookie: cookie },
      },
    )
    expect(response.status).toBe(409)
  })
})
