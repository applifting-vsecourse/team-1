// D-326: who viewed, printed, exported, entered or changed the health and meal restrictions of an application.
import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

const NOTE = "Astma · inhalátor u sebe."
const ALLERGIES = "Ořechy, laktóza"

type KitchenSnapshot = {
  termId: string
  snapshotProof: string | null
  allergies: { applicationId: string; allergies: string }[]
  specialRequests: { applicationId: string }[]
}

describe("access log of health and meal restrictions (integration)", () => {
  let prisma: PrismaService
  let applicationId: string
  let eventId: string
  let termId: string
  let organizer: string
  let foreignOrganizer: string
  let participant: string

  const request = (
    path: string,
    cookie: string,
    init: { method?: string; body?: unknown } = {},
  ): Promise<Response> =>
    fetch(api(path), {
      method: init.method ?? "GET",
      headers: {
        Cookie: cookie,
        ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })

  const log = () =>
    prisma.healthAccessLog.findMany({
      where: { applicationId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    })
  const kinds = async () => (await log()).map((row) => `${row.kind}:${row.subject}`)
  const clear = () => prisma.healthAccessLog.deleteMany({})
  const meals = `/organizer/events/${"EVENT"}/meals`
  const mealsOf = (path: string) => meals.replace("EVENT", eventId) + path

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    await fetch(api("/health")).catch(() => fetch(api("/health")))
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ucastnik@example.com" } })
    const application = await prisma.application.findFirstOrThrow({
      where: { userId: user.id, event: { name: "Letní kemp 2027" } },
      include: { terms: true },
    })
    applicationId = application.id
    eventId = application.eventId
    termId = application.terms[0]!.termId
    await prisma.applicationTerm.updateMany({
      where: { applicationId },
      data: { status: "CONFIRMED" },
    })
    organizer = await signIn("organizator@example.com", "password1")
    foreignOrganizer = await signIn("organizator2@example.com", "password2")
    participant = await signIn("ucastnik@example.com", "password4")
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  beforeEach(async () => {
    await clear()
    await prisma.changeRequest.deleteMany({ where: { applicationId } })
    await prisma.applicationHealth.deleteMany({ where: { applicationId } })
    await prisma.application.update({
      where: { id: applicationId },
      data: { allergies: null, specialRequest: null, noHealthRestriction: false },
    })
  })

  it("records nothing when there is nothing to view", async () => {
    await request(`/organizer/applications/${applicationId}/health`, organizer)
    await request(mealsOf(`/applications/${applicationId}`), organizer)
    expect(await log()).toEqual([])
  })

  it("records the viewing of a health note with who, never what", async () => {
    await prisma.applicationHealth.create({
      data: {
        organizationId: (
          await prisma.application.findUniqueOrThrow({ where: { id: applicationId } })
        ).organizationId,
        applicationId,
        note: NOTE,
        consentAt: new Date(),
      },
    })
    const response = await request(`/organizer/applications/${applicationId}/health`, organizer)
    expect(response.status).toBe(200)

    const [entry] = await log()
    expect(entry).toMatchObject({ kind: "VIEWED", subject: "HEALTH", termId: null })
    expect(entry!.actorName).toBeTruthy()
    expect(JSON.stringify(entry)).not.toContain("Astma")
  })

  it("records entering the health restriction, and withdrawing 'none' as a change", async () => {
    const put = (body: unknown) =>
      request(`/organizer/applications/${applicationId}/health`, organizer, {
        method: "PUT",
        body,
      })
    expect((await put({ note: NOTE, consentConfirmed: true })).status).toBe(200)
    expect(await kinds()).toEqual(["ENTERED:HEALTH"])

    await prisma.applicationHealth.deleteMany({ where: { applicationId } })
    await clear()
    expect((await put({ note: "", noRestriction: true, consentConfirmed: true })).status).toBe(200)
    expect((await put({ note: "", noRestriction: false, consentConfirmed: true })).status).toBe(200)
    expect(await kinds()).toEqual(["ENTERED:HEALTH", "CHANGED:HEALTH"])
  })

  it("records the applicant's entering and changing, not their viewing", async () => {
    const put = (path: string, body: unknown) =>
      request(`/participant/applications/${applicationId}/${path}`, participant, {
        method: "PUT",
        body,
      })
    expect((await put("health", { note: NOTE, consent: true })).status).toBe(200)
    const meals = { optionIds: [], allergies: ALLERGIES, specialRequest: "", noRestrictions: false }
    expect((await put("meals", meals)).status).toBe(200)
    expect((await put("meals", { ...meals, allergies: "Ořechy" })).status).toBe(200)
    // Reading their own data adds nothing.
    await request(`/participant/applications/${applicationId}/health`, participant)
    await request(`/participant/applications/${applicationId}/meals`, participant)

    expect(await kinds()).toEqual(["ENTERED:HEALTH", "ENTERED:MEALS", "CHANGED:MEALS"])
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ucastnik@example.com" } })
    expect((await log()).every((row) => row.actorId === user.id)).toBe(true)
    expect(JSON.stringify(await log())).not.toContain("Astma")
  })

  it("records a rejected health write nowhere", async () => {
    const response = await request(`/organizer/applications/${applicationId}/health`, organizer, {
      method: "PUT",
      body: { note: NOTE, consentConfirmed: false },
    })
    expect(response.status).toBe(400)
    expect(await log()).toEqual([])
  })

  it("records meals: first fill entered, later change changed, no change nothing", async () => {
    const put = (body: unknown) =>
      request(mealsOf(`/applications/${applicationId}`), organizer, { method: "PUT", body })
    const body = { optionIds: [], allergies: ALLERGIES, specialRequest: "", noRestrictions: false }
    expect((await put(body)).status).toBe(200)
    expect((await put(body)).status).toBe(200)
    expect((await put({ ...body, allergies: "Ořechy" })).status).toBe(200)
    expect(await kinds()).toEqual(["ENTERED:MEALS", "CHANGED:MEALS"])
    expect(JSON.stringify(await log())).not.toContain("Ořechy")
  })

  it("audits the restrictions on the application and only visible restrictions in the filtered roster", async () => {
    const { organizationId } = await prisma.application.findUniqueOrThrow({
      where: { id: applicationId },
    })
    const option = await prisma.mealOption.create({
      data: { organizationId, eventId, name: "Vegetarian", position: 100 },
    })
    try {
      await prisma.application.update({
        where: { id: applicationId },
        data: { allergies: ALLERGIES, mealOptions: { connect: { id: option.id } } },
      })
      const roster = mealsOf(`/terms/${termId}/participants`)
      expect((await request(mealsOf(`/applications/${applicationId}`), organizer)).status).toBe(200)
      expect((await request(`${roster}?q=no-matching-participant`, organizer)).status).toBe(200)
      expect((await request(`${roster}?diet=none`, organizer)).status).toBe(200)
      expect(await kinds()).toEqual(["VIEWED:MEALS"])

      const visible = await request(`${roster}?diet=restricted`, organizer)
      expect(visible.status).toBe(200)
      const body = await visible.text()
      expect(JSON.parse(body)).toMatchObject({
        rows: expect.arrayContaining([
          expect.objectContaining({ applicationId, restrictions: ["Vegetarian"] }),
        ]),
      })
      expect(body).not.toContain(ALLERGIES)
      expect(await kinds()).toEqual(["VIEWED:MEALS", "VIEWED:MEALS"])
    } finally {
      await prisma.mealOption.delete({ where: { id: option.id } })
    }
  })

  it("records one change per affected application and team member when options are renamed or withdrawn", async () => {
    const { organizationId } = await prisma.application.findUniqueOrThrow({
      where: { id: applicationId },
    })
    const actor = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
    })
    const original = await prisma.mealOption.findMany({
      where: { organizationId, eventId },
      orderBy: { position: "asc" },
      select: { id: true, name: true },
    })
    const withdrawn = await prisma.mealOption.createManyAndReturn({
      data: ["Test option A", "Test option B"].map((name, position) => ({
        organizationId,
        eventId,
        name,
        position: original.length + position,
      })),
      select: { id: true, name: true },
    })
    const addMember = (
      name: string,
      options: { id: string }[],
    ): Promise<{ id: string; name: string }> =>
      prisma.teamMember.create({
        data: {
          organizationId,
          eventId,
          name,
          function: "Instructor",
          gender: "FEMALE",
          mealOptions: { connect: options },
        },
        select: { id: true, name: true },
      })
    const member = await addMember("Jana", withdrawn)
    const unaffected = await addMember("Anna", original)
    const memberIds = [member.id, unaffected.id]
    const expectMemberChanges = async (count: number): Promise<void> => {
      const entries = await prisma.healthAccessLog.findMany({
        where: { teamMemberId: { in: memberIds } },
      })
      expect(entries).toHaveLength(count)
      for (const entry of entries) {
        expect(entry).toMatchObject({
          kind: "CHANGED",
          subject: "MEALS",
          actorId: actor.id,
          teamMemberId: member.id,
          teamMemberName: member.name,
        })
      }
    }
    try {
      await prisma.application.update({
        where: { id: applicationId },
        data: { mealOptions: { connect: withdrawn } },
      })

      const putOptions = (options: { id: string; name: string }[]): Promise<Response> =>
        request(mealsOf("/options"), organizer, { method: "PUT", body: { options } })

      const reordered = await putOptions([...original, ...[...withdrawn].reverse()])
      expect(reordered.status).toBe(200)
      expect(await kinds()).toEqual([])
      await expectMemberChanges(0)

      const renamed = withdrawn.map(({ id, name }) => ({ id, name: `${name} renamed` }))
      const renameResponse = await putOptions([...original, ...renamed])
      expect(renameResponse.status).toBe(200)
      expect(await renameResponse.json()).toEqual([...original, ...renamed])
      expect(await log()).toMatchObject([{ kind: "CHANGED", subject: "MEALS", actorId: actor.id }])
      await expectMemberChanges(1)
      expect(
        await prisma.application.count({
          where: {
            id: applicationId,
            AND: renamed.map(({ id }) => ({ mealOptions: { some: { id } } })),
          },
        }),
      ).toBe(1)

      const response = await putOptions(original)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual(original)
      await expectMemberChanges(2)
      expect(await log()).toMatchObject([
        { kind: "CHANGED", subject: "MEALS", actorId: actor.id },
        { kind: "CHANGED", subject: "MEALS", actorId: actor.id },
      ])
      expect(
        await prisma.application.count({
          where: {
            id: applicationId,
            mealOptions: { some: { id: { in: withdrawn.map(({ id }) => id) } } },
          },
        }),
      ).toBe(0)
    } finally {
      await prisma.teamMember.deleteMany({ where: { id: { in: memberIds } } })
      await prisma.mealOption.deleteMany({ where: { id: { in: withdrawn.map(({ id }) => id) } } })
    }
  })

  it("tells the state of the meals without the restrictions and without a record", async () => {
    await prisma.application.update({
      where: { id: applicationId },
      data: { allergies: ALLERGIES },
    })
    const response = await request(mealsOf(`/applications/${applicationId}/state`), organizer)
    const text = await response.text()
    expect(response.status).toBe(200)
    expect(JSON.parse(text)).toMatchObject({ applicationId, state: "restricted", editable: true })
    expect(text).not.toContain(ALLERGIES)
    expect(await kinds()).toEqual([])
  })

  async function snapshot(query = ""): Promise<{
    term: KitchenSnapshot
    actionBody: { termId: string; snapshotProof: string; applicationIds: string[] }
  }> {
    const response = await request(mealsOf(`/summary${query}`), organizer)
    expect(response.status).toBe(200)
    const terms = (await response.json()) as KitchenSnapshot[]
    const term = terms.find(({ snapshotProof }) => snapshotProof !== null)
    if (!term?.snapshotProof) throw new Error("Missing kitchen snapshot")
    const applicationIds = [
      ...new Set(
        [...term.allergies, ...term.specialRequests].map((person) => person.applicationId),
      ),
    ]
    return {
      term,
      actionBody: { termId: term.termId, snapshotProof: term.snapshotProof, applicationIds },
    }
  }

  it("records the kitchen summary of the fallback term, then its printing and export", async () => {
    await prisma.application.update({
      where: { id: applicationId },
      data: { allergies: ALLERGIES },
    })
    const { term, actionBody } = await snapshot("?termId=missing")
    expect(term.termId).toBe(termId)
    expect(term.allergies).toEqual(
      expect.arrayContaining([expect.objectContaining({ applicationId, allergies: ALLERGIES })]),
    )
    expect((await log()).map((row) => [row.kind, row.subject, row.termId])).toEqual([
      ["VIEWED", "KITCHEN_SUMMARY", termId],
    ])

    for (const action of ["PRINT", "EXPORT"]) {
      const response = await request(mealsOf("/summary/access"), organizer, {
        method: "POST",
        body: { action, ...actionBody },
      })
      expect(response.status).toBe(204)
    }
    expect(await kinds()).toEqual([
      "VIEWED:KITCHEN_SUMMARY",
      "PRINTED:KITCHEN_SUMMARY",
      "EXPORTED:KITCHEN_SUMMARY",
    ])
  })

  it("returns counts without named restrictions or summary audit in edit mode", async () => {
    await prisma.application.update({
      where: { id: applicationId },
      data: { allergies: ALLERGIES },
    })
    const response = await request(mealsOf("/summary?includeRestrictions=false"), organizer)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          termId,
          allergies: [],
          specialRequests: [],
          snapshotProof: null,
        }),
      ]),
    )
    expect(await kinds()).toEqual([])
  })

  it("requires the issued summary for the requested term and organizer", async () => {
    const { actionBody } = await snapshot()
    const unknown = await request(mealsOf("/summary/access"), organizer, {
      method: "POST",
      body: { ...actionBody, action: "PRINT", termId: "missing" },
    })
    expect(unknown.status).toBe(403)
    const foreign = await request(mealsOf("/summary/access"), foreignOrganizer, {
      method: "POST",
      body: { ...actionBody, action: "PRINT" },
    })
    expect(foreign.status).toBe(403)
  })

  it("records the applications named in the issued summary after a restriction changes", async () => {
    await prisma.application.update({
      where: { id: applicationId },
      data: { allergies: ALLERGIES },
    })
    const { actionBody } = await snapshot()
    await prisma.application.update({ where: { id: applicationId }, data: { allergies: null } })

    const response = await request(mealsOf("/summary/access"), organizer, {
      method: "POST",
      body: { ...actionBody, action: "PRINT" },
    })
    expect(response.status).toBe(204)
    expect(await kinds()).toEqual(["VIEWED:KITCHEN_SUMMARY", "PRINTED:KITCHEN_SUMMARY"])
  })

  it("records only changes to the applicant's no-restriction confirmation", async () => {
    const put = (noRestriction: boolean): Promise<Response> =>
      request(`/participant/applications/${applicationId}/health`, participant, {
        method: "PUT",
        body: { note: "", noRestriction, consent: true },
      })
    for (const confirmed of [false, true, true, false, false]) {
      expect((await put(confirmed)).status).toBe(200)
    }
    expect(await kinds()).toEqual(["ENTERED:HEALTH", "CHANGED:HEALTH"])
  })

  it("records the applicant's request to change a filled-in health restriction", async () => {
    const application = await prisma.application.findUniqueOrThrow({ where: { id: applicationId } })
    await prisma.applicationHealth.create({
      data: {
        organizationId: application.organizationId,
        applicationId,
        note: NOTE,
        consentAt: new Date(),
      },
    })
    const response = await request(
      `/participant/applications/${applicationId}/health-change-requests`,
      participant,
      { method: "POST", body: { note: "Jiná poznámka", consent: true } },
    )
    expect(response.status).toBe(201)
    expect(await kinds()).toEqual(["ENTERED:HEALTH"])
    expect(JSON.stringify(await log())).not.toContain("Jiná poznámka")
  })

  it("shows the notes of a health request only in its detail, records the viewing and the approval", async () => {
    const application = await prisma.application.findUniqueOrThrow({ where: { id: applicationId } })
    await prisma.applicationHealth.create({
      data: {
        organizationId: application.organizationId,
        applicationId,
        note: NOTE,
        consentAt: new Date(),
      },
    })
    const created = await prisma.changeRequest.create({
      data: {
        organizationId: application.organizationId,
        eventId,
        applicationId,
        applicantId: application.userId!,
        currentTermIds: [],
        requestedTermIds: [],
        kind: "HEALTH",
        healthNote: "Astma, alergie",
      },
    })
    const base = `/organizer/events/${eventId}/change-requests`

    const list = await (await request(base, organizer)).json()
    expect(list[0]).toMatchObject({ currentHealthNote: null, requestedHealthNote: null })
    expect(await log()).toEqual([])

    const detail = await (await request(`${base}/${created.id}`, organizer)).json()
    expect(detail).toMatchObject({ currentHealthNote: NOTE, requestedHealthNote: "Astma, alergie" })
    expect(await kinds()).toEqual(["VIEWED:HEALTH"])

    expect(
      (await request(`${base}/${created.id}/approve`, organizer, { method: "PATCH" })).status,
    ).toBe(204)
    expect(await kinds()).toEqual(["VIEWED:HEALTH", "CHANGED:HEALTH"])
    expect(JSON.stringify(await log())).not.toContain("alergie")
  })

  it("lists newest first, twenty per page, with the total", async () => {
    const application = await prisma.application.findUniqueOrThrow({ where: { id: applicationId } })
    const base = Date.now() - 60_000
    await prisma.healthAccessLog.createMany({
      data: Array.from({ length: 22 }, (_, index) => ({
        organizationId: application.organizationId,
        applicationId,
        actorName: `Org ${index}`,
        kind: "VIEWED" as const,
        subject: "HEALTH" as const,
        createdAt: new Date(base + index * 1000),
      })),
    })
    const path = `/organizer/applications/${applicationId}/health-access-log`
    const first = await (await request(path, organizer)).json()
    expect(first.total).toBe(22)
    expect(first.items).toHaveLength(20)
    expect(first.items[0].author).toBe("Org 21")

    const second = await (await request(`${path}?page=2`, organizer)).json()
    expect(second.items.map((item: { author: string }) => item.author)).toEqual(["Org 1", "Org 0"])
    expect((await request(`${path}?page=0`, organizer)).status).toBe(200)
    expect((await request(`${path}?page=x`, organizer)).status).toBe(400)
  })

  it("keeps the later pages still while new records are written", async () => {
    const { organizationId } = await prisma.application.findUniqueOrThrow({
      where: { id: applicationId },
    })
    const record = (actorName: string, createdAt: Date) => ({
      organizationId,
      applicationId,
      actorName,
      createdAt,
      kind: "VIEWED" as const,
      subject: "HEALTH" as const,
    })
    const base = Date.now() - 60_000
    await prisma.healthAccessLog.createMany({
      data: Array.from({ length: 21 }, (_, index) =>
        record(`Org ${index}`, new Date(base + index * 1000)),
      ),
    })
    const path = `/organizer/applications/${applicationId}/health-access-log`
    const first = await (await request(path, organizer)).json()
    await prisma.healthAccessLog.create({ data: record("Later", new Date()) })

    const second = await (
      await request(`${path}?page=2&upTo=${first.items[0].id}`, organizer)
    ).json()
    expect(second.total).toBe(21)
    expect(second.items.map((item: { author: string }) => item.author)).toEqual(["Org 0"])
    expect((await request(`${path}?page=2&upTo=unknown`, organizer)).status).toBe(403)

    for (const query of ["page=2&upTo=one&upTo=two", "page=1&page=2"]) {
      const response = await request(`${path}?${query}`, organizer)
      expect([query, response.status]).toEqual([query, 400])
      expect(await response.json()).toMatchObject({ code: "VALIDATION_FAILED" })
    }
  })

  it("keeps the log from another organization, a participant and a visitor", async () => {
    const path = `/organizer/applications/${applicationId}/health-access-log`
    expect((await request(path, foreignOrganizer)).status).toBe(403)
    expect((await request(path, participant)).status).toBe(403)
    expect((await request(path, "")).status).toBe(401)
  })
})
