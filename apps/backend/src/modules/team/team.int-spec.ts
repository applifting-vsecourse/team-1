import { PrismaService } from "@/core/prisma/prisma.service"
import { TermCapacity } from "@/modules/applications/domain/event-capacity"
import { NightlyOccupancy } from "@/modules/events/domain/nightly-occupancy"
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

  it("answers 403 for a member or stay that is not in this event", async () => {
    const added = await addMember()
    const stay = added.terms[0]!.teamMemberTermId
    expect((await request("/team/unknown-member", "PATCH", member())).status).toBe(403)
    expect((await request("/team/unknown-member", "DELETE")).status).toBe(403)
    expect((await bed("unknown-stay", { roomId: null })).status).toBe(403)
    expect((await bed(stay, { roomId: null }, "unknown-term")).status).toBe(403)
  })

  it("answers 403 for a room of another organization", async () => {
    const added = await addMember()
    const stay = added.terms[0]!.teamMemberTermId
    const foreignRoom = await prisma.room.findFirstOrThrow({
      where: { term: { event: { publicToken: "demo-horsky-vikend-2027" } } },
    })
    expect((await bed(stay, { roomId: foreignRoom.id })).status).toBe(403)
  })

  it("rejects member form references outside the event", async () => {
    const foreignTerm = await prisma.term.findFirstOrThrow({
      where: { event: { publicToken: "demo-horsky-vikend-2027" } },
    })
    const foreignOption = await prisma.mealOption.create({
      data: {
        organizationId: foreignTerm.organizationId,
        eventId: foreignTerm.eventId,
        name: "Vegan",
        position: 0,
      },
    })
    const added = await addMember()
    for (const fields of [{ termIds: [foreignTerm.id] }, { mealOptionIds: [foreignOption.id] }]) {
      expect((await request("/team", "POST", member(fields))).status).toBe(403)
      expect((await request(`/team/${added.id}`, "PATCH", member(fields))).status).toBe(403)
    }
  })

  it("refuses a bed request without a room", async () => {
    const added = await addMember()
    const stay = added.terms[0]!.teamMemberTermId
    expect((await bed(stay, {})).status).toBe(400)
    expect((await bed(stay, { roomId: null })).status).toBe(204)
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

  it("reports the team beds of each term in the list of terms", async () => {
    const teamCounts = async () =>
      ((await (await request("/terms")).json()) as { id: string; teamCount: number }[]).find(
        ({ id }) => id === termIds[0],
      )!.teamCount
    const added = await addMember()
    expect(await teamCounts()).toBe(0)

    await bed(added.terms[0]!.teamMemberTermId, { roomId: femaleRoomId })
    expect(await teamCounts()).toBe(1)
  })

  it("counts assigned team beds for every night of the term", async () => {
    const added = await addMember()
    await addMember({ name: "Petr Veselý", email: "petr@example.cz" })
    const occupancy = () => request(`/terms/${termIds[0]}/rooms/nightly-occupancy`)
    const before = await occupancy()
    expect(before.status).toBe(200)
    expect(await before.json()).toMatchObject({ nights: [], rooms: [] })

    expect((await bed(added.terms[0]!.teamMemberTermId, { roomId: femaleRoomId })).ok).toBe(true)
    const after = await occupancy()
    expect(after.status).toBe(200)
    const { nights, rooms } = (await after.json()) as NightlyOccupancy
    const term = await prisma.term.findUniqueOrThrow({ where: { id: termIds[0] } })
    expect(nights).toHaveLength((term.endsOn.getTime() - term.startsOn.getTime()) / 86_400_000)
    expect(nights.map((night) => night.occupied)).toEqual(nights.map(() => 1))
    expect(rooms).toHaveLength(1)
    expect(rooms[0]).toMatchObject({
      id: femaleRoomId,
      nights: nights.map(({ startsOn }) => ({ startsOn, occupied: 1, changes: [] })),
    })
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

  it("keeps a confirmed participant's individual bed in the term capacity", async () => {
    const confirmed = await prisma.applicationTerm.findFirstOrThrow({
      where: { termId: termIds[0], status: "CONFIRMED", application: { gender: "FEMALE" } },
    })
    const individual = await prisma.room.create({
      data: {
        organizationId: confirmed.organizationId,
        termId: termIds[0],
        name: "Individual",
        capacity: 1,
        individual: true,
      },
    })
    await prisma.roomAssignment.create({
      data: {
        organizationId: confirmed.organizationId,
        roomId: individual.id,
        applicationTermId: confirmed.id,
      },
    })
    const free = await freeFemale()
    await prisma.room.update({ where: { id: femaleRoomId }, data: { capacity: 101 - free } })
    expect(await freeFemale()).toBe(1)
    const added = await addMember()
    expect((await bed(added.terms[0]!.teamMemberTermId, { roomId: femaleRoomId })).status).toBe(204)
    expect(await freeFemale()).toBe(0)
  })

  it("requires room-lock confirmation for bed moves and release through member edits or deletion", async () => {
    const { organizationId } = await prisma.room.update({
      where: { id: femaleRoomId },
      data: { isLocked: true },
    })
    const destination = await prisma.room.create({
      data: {
        organizationId,
        termId: termIds[0],
        name: "102",
        gender: "FEMALE",
        capacity: 100,
        isLocked: true,
      },
    })
    const added = await addMember({ termIds })
    const stay = added.terms.find(({ termId }) => termId === termIds[0])!.teamMemberTermId
    const assign = await bed(stay, { roomId: femaleRoomId })
    expect(assign.status).toBe(409)
    expect(await assign.json()).toMatchObject({ code: "ROOM_LOCKED" })
    expect(
      (await bed(stay, { roomId: femaleRoomId, confirmedRoomIds: [femaleRoomId] })).status,
    ).toBe(204)

    expect(
      (await bed(stay, { roomId: destination.id, confirmedRoomIds: [femaleRoomId] })).status,
    ).toBe(409)
    expect(
      (
        await bed(stay, {
          roomId: destination.id,
          confirmedRoomIds: [femaleRoomId, destination.id],
        })
      ).status,
    ).toBe(204)
    expect((await bed(stay, { roomId: null })).status).toBe(409)
    expect(
      (await request(`/team/${added.id}`, "PATCH", member({ termIds: [termIds[1]] }))).status,
    ).toBe(409)
    expect((await request(`/team/${added.id}`, "DELETE")).status).toBe(409)
    expect(
      await prisma.roomAssignment.findUnique({ where: { teamMemberTermId: stay } }),
    ).toMatchObject({ roomId: destination.id })

    expect(
      (await request(`/team/${added.id}`, "DELETE", { confirmedRoomIds: [destination.id] })).status,
    ).toBe(204)
    expect(await prisma.room.findUnique({ where: { id: destination.id } })).toMatchObject({
      isLocked: true,
    })
  })

  it("keeps team beds occupied and out of the participant assignment proposal", async () => {
    // Leave one physical bed in the only room. The team holds it even when the term is over capacity.
    await prisma.room.update({ where: { id: femaleRoomId }, data: { capacity: 1 } })
    const added = await addMember()
    const stay = added.terms[0]!.teamMemberTermId
    expect((await bed(stay, { roomId: femaleRoomId, confirmOverCapacity: true })).status).toBe(204)
    const proposal = await request(`/terms/${termIds[0]}/room-assignments/proposal`, "POST")
    expect(proposal.status).toBe(200)
    expect(await proposal.json()).toMatchObject({
      placements: [],
      unplaced: expect.arrayContaining([expect.objectContaining({ reason: "NO_FREE_BED" })]),
    })
    expect(
      await prisma.roomAssignment.findUnique({ where: { teamMemberTermId: stay } }),
    ).toMatchObject({ roomId: femaleRoomId })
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

  it("lists the member in the room and, without a bed, among the unassigned of the term", async () => {
    const added = await addMember()
    const stay = added.terms[0]!.teamMemberTermId
    const read = async () =>
      (await (await request(`/terms/${termIds[0]}/room-assignments`)).json()) as {
        rooms: { id: string; team: { name: string }[] }[]
        unassignedTeam: { name: string }[]
      }

    expect((await read()).unassignedTeam.map(({ name }) => name)).toEqual(["Jana Nováková"])
    await bed(stay, { roomId: femaleRoomId })
    const assigned = await read()
    expect(assigned.unassignedTeam).toEqual([])
    expect(
      assigned.rooms.find(({ id }) => id === femaleRoomId)!.team.map(({ name }) => name),
    ).toEqual(["Jana Nováková"])
  })

  describe("access log of the meal restrictions", () => {
    const ALLERGIES = "Ořechy, laktóza"
    const logOf = (memberId: string) =>
      prisma.healthAccessLog.findMany({
        where: { teamMemberId: memberId },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      })
    const kindsOf = async (memberId: string) =>
      (await logOf(memberId)).map((row) => `${row.kind}:${row.subject}`)
    const logPage = (memberId: string, session = cookie) =>
      fetch(api(`/organizer/team-members/${memberId}/health-access-log`), {
        headers: { Cookie: session },
      })

    const readMeals = async (id: string) => {
      const response = await request(`/team/${id}/meals`)
      expect(response.status).toBe(200)
      return (await response.json()) as {
        mealOptionIds: string[]
        allergies: string | null
        version: string
      }
    }

    it("records entering and changing the restrictions at the member, never the data", async () => {
      const applicationRecords = await prisma.healthAccessLog.count()
      const created = await addMember({ allergies: ALLERGIES })
      expect(await kindsOf(created.id)).toEqual(["ENTERED:MEALS"])

      const sameAgain = await request(
        `/team/${created.id}`,
        "PATCH",
        member({ allergies: ALLERGIES }),
      )
      expect(sameAgain.status).toBe(200)
      expect(await kindsOf(created.id)).toEqual(["ENTERED:MEALS"])

      const { version } = await readMeals(created.id)
      await request(
        `/team/${created.id}`,
        "PATCH",
        member({ allergies: "Celer", mealsVersion: version }),
      )
      expect(await kindsOf(created.id)).toEqual(["ENTERED:MEALS", "VIEWED:MEALS", "CHANGED:MEALS"])

      const rows = await logOf(created.id)
      expect(rows.every((row) => row.applicationId === null)).toBe(true)
      expect(JSON.stringify(rows)).not.toMatch(/Ořechy|laktóza|Celer/)
      expect(await prisma.healthAccessLog.count()).toBe(applicationRecords + 3)
    })

    it("keeps the stored restrictions when an edit comes from a client that never read them", async () => {
      const created = await addMember({ allergies: ALLERGIES })
      // An older client sends empty fields even when editing only the phone number.
      const response = await request(
        `/team/${created.id}`,
        "PATCH",
        member({ phone: "+420 777 000 111", allergies: "", mealOptionIds: [] }),
      )
      expect(response.status).toBe(200)
      expect(await kindsOf(created.id)).toEqual(["ENTERED:MEALS"])
      const stored = await prisma.teamMember.findUniqueOrThrow({ where: { id: created.id } })
      expect(stored).toMatchObject({ allergies: ALLERGIES, phone: "+420 777 000 111" })

      const contactOnly = await request(
        `/team/${created.id}`,
        "PATCH",
        member({ phone: "777", mealsVersion: null }),
      )
      expect(contactOnly.status).toBe(200)
      expect(await kindsOf(created.id)).toEqual(["ENTERED:MEALS"])
      const { version } = await readMeals(created.id)
      const cleared = await request(
        `/team/${created.id}`,
        "PATCH",
        member({ allergies: "", mealsVersion: version }),
      )
      expect(cleared.status).toBe(200)
      expect(await kindsOf(created.id)).toEqual(["ENTERED:MEALS", "VIEWED:MEALS", "CHANGED:MEALS"])
      expect(
        (await prisma.teamMember.findUniqueOrThrow({ where: { id: created.id } })).allergies,
      ).toBeNull()
    })

    it("does not overwrite restrictions entered or changed after the editor's last read", async () => {
      const { id } = await addMember()
      const save = (allergies: string, mealsVersion: string | null) =>
        request(`/team/${id}`, "PATCH", member({ allergies, mealsVersion }))
      expect((await save(ALLERGIES, null)).status).toBe(200)
      expect((await save("Celer", null)).status).toBe(409)
      const { version } = await readMeals(id)
      expect((await save("Celer", version)).status).toBe(200)
      const stale = await save("", version)
      expect(stale.status).toBe(409)
      expect(await stale.json()).toMatchObject({ code: "TEAM_MEMBER_CHANGED" })
      expect(await kindsOf(id)).toEqual(["ENTERED:MEALS", "VIEWED:MEALS", "CHANGED:MEALS"])
      expect((await readMeals(id)).allergies).toBe("Celer")
    })

    it("records a change at the members who lose a withdrawn meal option", async () => {
      const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
      const option = await prisma.mealOption.create({
        data: { organizationId: event.organizationId, eventId, name: "Test option", position: 99 },
      })
      const created = await addMember({ mealOptionIds: [option.id] })
      const { version } = await readMeals(created.id)
      const other = await addMember({ name: "Petr Jiný", email: "petr@example.cz" })
      const original = await prisma.mealOption.findMany({
        where: { eventId, id: { not: option.id } },
        orderBy: { position: "asc" },
        select: { id: true, name: true },
      })
      const response = await fetch(api(`/organizer/events/${eventId}/meals/options`), {
        method: "PUT",
        headers: { Cookie: cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ options: original }),
      })
      expect(response.status).toBe(200)
      const stale = await request(
        `/team/${created.id}`,
        "PATCH",
        member({ allergies: "Celer", mealsVersion: version }),
      )
      expect(stale.status).toBe(409)
      expect(await kindsOf(created.id)).toEqual(["ENTERED:MEALS", "VIEWED:MEALS", "CHANGED:MEALS"])
      expect(await logOf(other.id)).toEqual([])
    })

    it("records nothing for a member without restrictions", async () => {
      const created = await addMember()
      await request(`/team/${created.id}`, "PATCH", member({ name: "Jana Nová" }))
      expect(await logOf(created.id)).toEqual([])
      const response = await request(`/team/${created.id}/meals`)
      expect(response.status).toBe(200)
      expect(await logOf(created.id)).toEqual([])
    })

    it("keeps the restrictions out of the list and records the viewing when they are read", async () => {
      const created = await addMember({ allergies: ALLERGIES })
      const listed = (await team()).members.find(({ id }) => id === created.id)!
      expect(listed).toMatchObject({ hasMealRestriction: true })
      expect(listed).not.toHaveProperty("allergies")
      expect(listed).not.toHaveProperty("mealOptionIds")
      expect(listed).not.toHaveProperty("updatedAt")

      const response = await request(`/team/${created.id}/meals`)
      expect(response.headers.get("cache-control")).toBe("private, no-store")
      expect(await response.json()).toEqual({
        mealOptionIds: [],
        allergies: ALLERGIES,
        version: expect.any(String),
      })
      expect(await kindsOf(created.id)).toEqual(["ENTERED:MEALS", "VIEWED:MEALS"])

      const foreign = await signIn("organizator2@example.com", "password2")
      expect((await request(`/team/${created.id}/meals`, "GET", undefined, foreign)).status).toBe(
        403,
      )
      expect(await kindsOf(created.id)).toHaveLength(2)
    })

    it("records the kitchen summary, its printing and export at each member it names", async () => {
      const named = await addMember({ allergies: ALLERGIES })
      const quiet = await addMember({ name: "Petr Klidný", email: "petr@example.cz" })
      const summary = await fetch(
        api(`/organizer/events/${eventId}/meals/summary?termId=${termIds[0]}`),
        { headers: { Cookie: cookie } },
      )
      const terms = (await summary.json()) as {
        termId: string
        snapshotProof: string | null
        allergies: { applicationId: string }[]
        specialRequests: { applicationId: string }[]
        team: { id: string }[]
      }[]
      const term = terms.find(({ termId }) => termId === termIds[0])!
      expect(term.team.map(({ id }) => id)).toEqual([named.id])
      expect(await kindsOf(named.id)).toEqual(["ENTERED:MEALS", "VIEWED:KITCHEN_SUMMARY"])
      expect(await logOf(quiet.id)).toEqual([])

      const body = {
        termId: term.termId,
        snapshotProof: term.snapshotProof,
        applicationIds: [
          ...new Set([...term.allergies, ...term.specialRequests].map((a) => a.applicationId)),
        ],
        teamMemberIds: [named.id],
      }
      const print = (extra: object = {}, session = cookie) =>
        fetch(api(`/organizer/events/${eventId}/meals/summary/access`), {
          method: "POST",
          headers: { Cookie: session, "Content-Type": "application/json" },
          body: JSON.stringify({ action: "PRINT", ...body, ...extra }),
        })
      expect((await print()).status).toBe(204)
      expect((await print({ action: "EXPORT" })).status).toBe(204)
      expect(await kindsOf(named.id)).toEqual([
        "ENTERED:MEALS",
        "VIEWED:KITCHEN_SUMMARY",
        "PRINTED:KITCHEN_SUMMARY",
        "EXPORTED:KITCHEN_SUMMARY",
      ])
      // A member that was not in the issued summary cannot be added to the record.
      expect((await print({ teamMemberIds: [named.id, quiet.id] })).status).toBe(403)
      expect(await kindsOf(quiet.id)).toEqual([])
    })

    it("lists the records of a member newest first, for the organizers of its organization only", async () => {
      const created = await addMember({ allergies: ALLERGIES })
      const { version } = await readMeals(created.id)
      await request(
        `/team/${created.id}`,
        "PATCH",
        member({ allergies: "Celer", mealsVersion: version }),
      )

      const response = await logPage(created.id)
      expect(response.status).toBe(200)
      const page = (await response.json()) as {
        total: number
        items: { kind: string; subject: string; author: string }[]
      }
      expect(page.total).toBe(3)
      expect(page.items.map(({ kind }) => kind)).toEqual(["CHANGED", "VIEWED", "ENTERED"])
      expect(JSON.stringify(page)).not.toMatch(/Ořechy|Celer/)

      expect((await logPage(created.id, "")).status).toBe(401)
      const foreign = await signIn("organizator2@example.com", "password2")
      const forbidden = await logPage(created.id, foreign)
      const missing = await logPage("missing")
      expect(forbidden.status).toBe(403)
      expect(missing.status).toBe(403)
      expect(await missing.json()).toEqual(await forbidden.json())
      const participant = await signIn("ucastnik@example.com", "password4")
      expect((await logPage(created.id, participant)).status).toBe(403)
    })

    it("keeps the records, with the member's name, after the member is removed (D-405)", async () => {
      const created = await addMember({ allergies: ALLERGIES })
      expect(await logOf(created.id)).toHaveLength(1)
      expect((await request(`/team/${created.id}`, "DELETE", {})).status).toBe(204)
      expect(await logOf(created.id)).toEqual([])
      const kept = await prisma.healthAccessLog.findMany({
        where: { teamMemberName: created.name, teamMemberId: null },
      })
      expect(kept.map((row) => `${row.kind}:${row.subject}`)).toEqual(["ENTERED:MEALS"])
      expect(kept[0]!.actorName).toBeTruthy()
      expect(JSON.stringify(kept)).not.toContain("Ořechy")
      expect((await logPage(created.id)).status).toBe(403)
    })
  })
})

describe("organizing team in the automatic evaluation (integration)", () => {
  let prisma: PrismaService
  let publicToken: string
  let eventId: string
  let termId: string
  let roomId: string
  let cookie: string
  let counter = 0

  const submitWoman = async (): Promise<string> => {
    const response = await fetch(api(`/public/events/${publicToken}/applications`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `team-eval-${++counter}@example.com`,
        consent: true,
        participants: [
          {
            firstName: "Test",
            lastName: `Woman${counter}`,
            birthDate: "2014-05-18",
            gender: "FEMALE",
            termIds: [termId],
          },
        ],
      }),
    })
    expect(response.status).toBe(201)
    const body = (await response.json()) as { applications: { terms: { status: string }[] }[] }
    return body.applications[0]!.terms[0]!.status
  }

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    const organization = await prisma.organization.findFirstOrThrow({
      where: { name: { not: "" } },
      orderBy: { createdAt: "asc" },
    })
    publicToken = "team-eval-event"
    const event = await prisma.event.create({
      data: {
        organizationId: organization.id,
        name: "Team eval",
        publicToken,
        registrationLaunchedAt: new Date(),
        terms: {
          create: {
            organizationId: organization.id,
            number: 1,
            name: "T1",
            startsOn: new Date("2027-07-01"),
            endsOn: new Date("2027-07-02"),
            priceCzk: 1000,
            rooms: {
              create: [
                { organizationId: organization.id, name: "A", capacity: 2, gender: "FEMALE" },
              ],
            },
          },
        },
      },
      include: { terms: { include: { rooms: true } } },
    })
    eventId = event.id
    termId = event.terms[0]!.id
    roomId = event.terms[0]!.rooms[0]!.id
    cookie = await signIn("organizator@example.com", "password1")
  })
  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("puts the next applicant on the waitlist once a team member holds the last free bed", async () => {
    const created = await fetch(api(`/organizer/events/${eventId}/team`), {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Eva Vedoucí",
        function: "Vedoucí",
        phone: "+420 777 123 456",
        gender: "FEMALE",
        termIds: [termId],
      }),
    })
    expect(created.status).toBe(201)
    const stay = ((await created.json()) as { terms: { teamMemberTermId: string }[] }).terms[0]!
    // Joining the term takes no bed (D-372): both beds are still open to applicants.
    expect(await submitWoman()).toBe("CONFIRMED")
    const assigned = await fetch(
      api(`/organizer/events/${eventId}/team/terms/${termId}/stays/${stay.teamMemberTermId}/bed`),
      {
        method: "PUT",
        headers: { Cookie: cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ roomId }),
      },
    )
    expect(assigned.status).toBe(204)
    expect(await submitWoman()).toBe("WAITLISTED")
  })
})
