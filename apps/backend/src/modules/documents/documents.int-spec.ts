// Documents an event asks for: a form to print, the paper recorded as handed in, a file the applicant
// uploads and the organizer accepts or returns (D-394).
import { PrismaService } from "@/core/prisma/prisma.service"
import {
  api,
  connectTestPrisma,
  latestEmailTo,
  resetAndSeed,
  signIn,
} from "@/test/integration/test-api"

type EventDocument = {
  id: string
  name: string
  dueDate: string | null
  hasForm: boolean
  acceptsUpload: boolean
  uploadedCount: number
}
type DocumentState = {
  id: string
  name: string
  progress: "HANDED_IN" | "PENDING_REVIEW" | "RETURNED" | "MISSING"
  isOverdue: boolean
  paperSubmittedAt: string | null
  canUpload: boolean
  canRemove: boolean
  upload: { status: string; returnReason: string | null; contentType: string } | null
}

const pdf = () => Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.from("document body")])
const png = () =>
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5, 6, 7, 8])

describe("documents (integration)", () => {
  let prisma: PrismaService
  let organizer: string
  let otherOrganizer: string
  let participant: string
  let otherParticipant: string
  let eventId: string
  let applicationId: string

  const send = (path: string, cookie: string, method = "GET", body?: unknown): Promise<Response> =>
    fetch(api(path), {
      method,
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  const multipart = (
    path: string,
    cookie: string,
    method: string,
    field: string,
    file: { data: Buffer; type: string; name: string },
    payload?: unknown,
  ): Promise<Response> => {
    const form = new FormData()
    if (payload !== undefined) form.set("payload", JSON.stringify(payload))
    form.set(field, new Blob([new Uint8Array(file.data)], { type: file.type }), file.name)
    return fetch(api(path), { method, headers: { Cookie: cookie }, body: form })
  }
  const documents = () => `/organizer/events/${eventId}/documents`
  const ofApplication = () => `/organizer/applications/${applicationId}/documents`
  const mine = () => `/participant/applications/${applicationId}/documents`
  const list = async (): Promise<EventDocument[]> => (await send(documents(), organizer)).json()
  const stateFor = async (documentId: string, cookie = participant): Promise<DocumentState> => {
    const path = cookie === organizer ? ofApplication() : mine()
    const states: DocumentState[] = await (await send(path, cookie)).json()
    return states.find(({ id }) => id === documentId)!
  }
  const create = async (
    payload: object = { name: "Bezinfekčnost", acceptsUpload: true },
  ): Promise<string> => {
    const response = await send(documents(), organizer, "POST", payload)
    expect(response.status).toBe(201)
    return ((await response.json()) as { id: string }).id
  }

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    organizer = await signIn("organizator@example.com", "password1")
    otherOrganizer = await signIn("organizator2@example.com", "password2")
    participant = await signIn("ucastnik@example.com", "password4")
    otherParticipant = await signIn("ucastnik2@example.com", "password5")
    const application = await prisma.application.findFirstOrThrow({
      where: {
        user: { email: "ucastnik@example.com" },
        event: { publicToken: "demo-letni-kemp-2027" },
      },
    })
    applicationId = application.id
    eventId = application.eventId
  })

  beforeEach(async () => {
    await prisma.eventDocument.deleteMany({ where: { eventId } })
    await prisma.healthAccessLog.deleteMany({})
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  describe("the documents of an event", () => {
    it("adds a document with a deadline and one without", async () => {
      await create({ name: "Bezinfekčnost", dueDate: "2027-06-30" })
      await create({ name: "Souhlas zákonného zástupce" })
      const rows = await list()
      expect(rows.map(({ name, dueDate }) => ({ name, dueDate }))).toEqual([
        { name: "Bezinfekčnost", dueDate: "2027-06-30" },
        { name: "Souhlas zákonného zástupce", dueDate: null },
      ])
    })

    it("refuses a missing name and a date that does not exist", async () => {
      expect((await send(documents(), organizer, "POST", { name: "  " })).status).toBe(400)
      expect(
        (await send(documents(), organizer, "POST", { name: "A", dueDate: "2027-02-30" })).status,
      ).toBe(400)
    })

    it("stores a PDF form, lets the organizer and the applicant download it and drops it again", async () => {
      const response = await multipart(
        documents(),
        organizer,
        "POST",
        "form",
        { data: pdf(), type: "application/pdf", name: "formulář.pdf" },
        { name: "Bezinfekčnost" },
      )
      expect(response.status).toBe(201)
      const { id } = (await response.json()) as { id: string }
      expect((await list())[0]).toMatchObject({ hasForm: true })

      const form = await send(`${documents()}/${id}/form?download=1`, organizer)
      expect(form.status).toBe(200)
      expect(form.headers.get("content-type")).toBe("application/pdf")
      expect(form.headers.get("cache-control")).toBe("private, no-store")
      expect(Buffer.from(await form.arrayBuffer()).equals(pdf())).toBe(true)

      const forApplicant = await send(`${mine()}/${id}/form`, participant)
      expect(forApplicant.status).toBe(200)

      const dropped = await send(`${documents()}/${id}`, organizer, "PUT", {
        name: "Bezinfekčnost",
        removeForm: true,
      })
      expect(dropped.status).toBe(204)
      expect((await list())[0]).toMatchObject({ hasForm: false })
      expect((await send(`${mine()}/${id}/form`, participant)).status).toBe(403)
    })

    it("refuses a form that is not a PDF and one over 10 MB", async () => {
      const notPdf = await multipart(
        documents(),
        organizer,
        "POST",
        "form",
        { data: png(), type: "image/png", name: "a.png" },
        { name: "A" },
      )
      expect(notPdf.status).toBe(400)
      expect(((await notPdf.json()) as { code: string }).code).toBe("DOCUMENT_FORM_INVALID_TYPE")

      const big = Buffer.concat([pdf(), Buffer.alloc(10 * 1024 * 1024)])
      const tooLarge = await multipart(
        documents(),
        organizer,
        "POST",
        "form",
        { data: big, type: "application/pdf", name: "big.pdf" },
        { name: "A" },
      )
      expect(tooLarge.status).toBe(400)
      expect(((await tooLarge.json()) as { code: string }).code).toBe("DOCUMENT_FILE_TOO_LARGE")
      expect(await list()).toEqual([])
    })

    it("lets the deadline change and applies it to everyone at once", async () => {
      const id = await create({ name: "Bezinfekčnost", dueDate: "2020-01-01" })
      expect((await stateFor(id)).isOverdue).toBe(true)
      await send(`${documents()}/${id}`, organizer, "PUT", {
        name: "Bezinfekčnost",
        dueDate: "2999-01-01",
      })
      expect((await stateFor(id)).isOverdue).toBe(false)
      await send(`${documents()}/${id}`, organizer, "PUT", { name: "Bezinfekčnost" })
      expect((await list())[0].dueDate).toBeNull()
      expect((await stateFor(id)).isOverdue).toBe(false)
    })

    it("deletes a document nobody has handed in, and refuses one that has something recorded", async () => {
      const id = await create({ name: "Smazat" })
      expect((await send(`${documents()}/${id}`, otherOrganizer, "DELETE")).status).toBe(403)
      expect((await send(`${documents()}/${id}`, organizer, "DELETE")).status).toBe(204)
      expect(await list()).toEqual([])
      expect((await send(`${documents()}/${id}`, organizer, "DELETE")).status).toBe(403)

      const used = await create({ name: "Odevzdáno" })
      await send(`${ofApplication()}/${used}/paper`, organizer, "PUT", { isSubmitted: true })
      const refused = await send(`${documents()}/${used}`, organizer, "DELETE")
      expect(refused.status).toBe(409)
      expect(((await refused.json()) as { code: string }).code).toBe("DOCUMENT_IN_USE")
      // Taking the record back frees the document again.
      await send(`${ofApplication()}/${used}/paper`, organizer, "PUT", { isSubmitted: false })
      expect((await send(`${documents()}/${used}`, organizer, "DELETE")).status).toBe(204)
    })

    it("keeps documents of another organization out of reach", async () => {
      const id = await create()
      expect((await send(documents(), otherOrganizer)).status).toBe(403)
      expect(
        (await send(`${documents()}/${id}`, otherOrganizer, "PUT", { name: "X" })).status,
      ).toBe(403)
      expect((await send(ofApplication(), otherOrganizer)).status).toBe(403)
    })

    it("is off with the module switched off", async () => {
      await prisma.event.update({
        where: { id: eventId },
        data: { documentsLogisticsEnabled: false },
      })
      try {
        const response = await send(documents(), organizer)
        expect(response.status).toBe(403)
        expect(((await response.json()) as { code: string }).code).toBe("MODULE_DISABLED")
        expect((await send(mine(), participant)).status).toBe(403)
      } finally {
        await prisma.event.update({
          where: { id: eventId },
          data: { documentsLogisticsEnabled: true },
        })
      }
    })
  })

  describe("paper", () => {
    it("records the paper as handed in with who and when, and cancels the record", async () => {
      const id = await create({ name: "Souhlas" })
      expect((await stateFor(id)).progress).toBe("MISSING")
      expect(
        (await send(`${ofApplication()}/${id}/paper`, organizer, "PUT", { isSubmitted: true }))
          .status,
      ).toBe(204)
      const handedIn = await stateFor(id, organizer)
      expect(handedIn.progress).toBe("HANDED_IN")
      expect(handedIn.paperSubmittedAt).not.toBeNull()
      const row = await prisma.applicationDocument.findFirstOrThrow({ where: { applicationId } })
      expect(row.paperSubmittedById).not.toBeNull()

      await send(`${ofApplication()}/${id}/paper`, organizer, "PUT", { isSubmitted: false })
      expect((await stateFor(id)).progress).toBe("MISSING")
    })

    it("shows who lacks a document in the list of applications and on the attention card", async () => {
      const id = await create({ name: "Souhlas" })
      const missing = async () =>
        (
          (await (
            await send(`/organizer/events/${eventId}/applications?document=MISSING`, organizer)
          ).json()) as { id: string }[]
        ).map(({ id }) => id)
      const card = async () =>
        (
          (await (await send(`/organizer/events/${eventId}/attention`, organizer)).json()) as {
            missingDocumentCount: number
          }
        ).missingDocumentCount
      expect(await missing()).toContain(applicationId)
      const before = await card()
      expect(before).toBeGreaterThan(0)
      await send(`${ofApplication()}/${id}/paper`, organizer, "PUT", { isSubmitted: true })
      expect(await missing()).not.toContain(applicationId)
      expect(await card()).toBe(before - 1)
    })

    it("asks documents only of confirmed applications and shows the nearest deadline still owed", async () => {
      await create({ name: "Prošlý", dueDate: "2020-01-01" })
      await create({ name: "Budoucí", dueDate: "2099-01-01" })
      const attention = async () =>
        (await (await send(`/organizer/events/${eventId}/attention`, organizer)).json()) as {
          missingDocumentCount: number
          nearestDocumentDue: string | null
        }
      // The deadline has passed, yet somebody still owes it: the card shows it, not "no deadline".
      expect((await attention()).nearestDocumentDue).toBe("2020-01-01")
      const terms = await prisma.applicationTerm.findMany({ where: { applicationId } })
      const confirmed = terms.map(({ id, status }) => ({ id, status }))
      try {
        await prisma.applicationTerm.updateMany({
          where: { applicationId },
          data: { status: "WAITLISTED" },
        })
        expect(await (await send(mine(), participant)).json()).toEqual([])
        const listed = (await (
          await send(`/organizer/events/${eventId}/applications?document=MISSING`, organizer)
        ).json()) as { id: string }[]
        expect(listed.map(({ id }) => id)).not.toContain(applicationId)
      } finally {
        for (const { id, status } of confirmed) {
          await prisma.applicationTerm.update({ where: { id }, data: { status } })
        }
      }
    })

    it("keeps another applicant and a stranger from the application's documents", async () => {
      await create()
      expect((await send(mine(), otherParticipant)).status).toBe(403)
    })
  })

  describe("upload", () => {
    const upload = (id: string, data: Buffer, type: string, name: string, cookie = participant) =>
      multipart(`${mine()}/${id}/file`, cookie, "PUT", "file", { data, type, name })

    it("refuses an upload for a document that is not uploaded online", async () => {
      const id = await create({ name: "Jen papír", acceptsUpload: false })
      const response = await upload(id, pdf(), "application/pdf", "a.pdf")
      expect(response.status).toBe(409)
      expect(((await response.json()) as { code: string }).code).toBe(
        "DOCUMENT_UPLOAD_NOT_ACCEPTED",
      )
    })

    it("takes a PDF and a photo, replaces a waiting file and lets the applicant take it back", async () => {
      const id = await create()
      expect((await upload(id, pdf(), "application/pdf", "lékař.pdf")).status).toBe(204)
      expect(await stateFor(id)).toMatchObject({
        progress: "PENDING_REVIEW",
        canRemove: true,
        upload: { status: "PENDING_REVIEW", contentType: "application/pdf" },
      })
      expect((await upload(id, png(), "image/png", "sken.png")).status).toBe(204)
      expect((await stateFor(id)).upload?.contentType).toBe("image/png")

      expect((await send(`${mine()}/${id}/file`, participant, "DELETE")).status).toBe(204)
      expect(await stateFor(id)).toMatchObject({ progress: "MISSING", upload: null })
    })

    it("refuses what is not a document and what is over 10 MB, whatever the file says it is", async () => {
      const id = await create()
      const text = await upload(id, Buffer.from("not a pdf"), "application/pdf", "fake.pdf")
      expect(text.status).toBe(400)
      expect(((await text.json()) as { code: string }).code).toBe("DOCUMENT_FILE_INVALID_TYPE")
      const big = await upload(
        id,
        Buffer.concat([pdf(), Buffer.alloc(10 * 1024 * 1024)]),
        "application/pdf",
        "big.pdf",
      )
      expect(big.status).toBe(400)
      expect(((await big.json()) as { code: string }).code).toBe("DOCUMENT_FILE_TOO_LARGE")
      expect((await stateFor(id)).upload).toBeNull()
    })

    it("lets another applicant neither upload nor see the file", async () => {
      const id = await create()
      await upload(id, pdf(), "application/pdf", "a.pdf")
      expect((await upload(id, pdf(), "application/pdf", "a.pdf", otherParticipant)).status).toBe(
        403,
      )
      expect((await send(`${mine()}/${id}/file`, otherParticipant)).status).toBe(403)
      expect((await send(`${mine()}/${id}/file`, participant)).status).toBe(200)
    })

    it("lets the organizer open the file, and every opening is recorded as an access to health data", async () => {
      const id = await create()
      await upload(id, pdf(), "application/pdf", "a.pdf")
      const opened = await send(`${ofApplication()}/${id}/file`, organizer)
      expect(opened.status).toBe(200)
      expect(opened.headers.get("cache-control")).toBe("private, no-store")
      expect(Buffer.from(await opened.arrayBuffer()).equals(pdf())).toBe(true)
      await send(`${ofApplication()}/${id}/file?download=1`, organizer)
      const log = await prisma.healthAccessLog.findMany({ where: { applicationId } })
      expect(log).toHaveLength(2)
      expect(log[0]).toMatchObject({ kind: "VIEWED", subject: "DOCUMENT" })
      expect(log[0].actorName).not.toBe("")
      // A refused request leaves no record.
      await send(`${ofApplication()}/${id}/file`, otherOrganizer)
      expect(await prisma.healthAccessLog.count({ where: { applicationId } })).toBe(2)
    })

    it("accepts the file: it replaces the paper and no other file can be sent in", async () => {
      const id = await create()
      await upload(id, pdf(), "application/pdf", "a.pdf")
      expect((await send(`${ofApplication()}/${id}/accept`, organizer, "POST")).status).toBe(204)
      expect(await stateFor(id)).toMatchObject({
        progress: "HANDED_IN",
        canUpload: false,
        canRemove: false,
      })
      const again = await upload(id, png(), "image/png", "b.png")
      expect(again.status).toBe(409)
      expect(((await again.json()) as { code: string }).code).toBe("DOCUMENT_FILE_DECIDED")
      expect((await send(`${mine()}/${id}/file`, participant, "DELETE")).status).toBe(409)
      // Deciding twice is refused.
      expect((await send(`${ofApplication()}/${id}/accept`, organizer, "POST")).status).toBe(409)
    })

    it("returns the file with a reason, tells the applicant by e-mail without it and takes a new file", async () => {
      const id = await create({ name: "Potvrzení od lékaře", acceptsUpload: true })
      await upload(id, pdf(), "application/pdf", "a.pdf")
      expect(
        (await send(`${ofApplication()}/${id}/return`, organizer, "POST", { reason: " " })).status,
      ).toBe(400)
      const returned = await send(`${ofApplication()}/${id}/return`, organizer, "POST", {
        reason: "Chybí razítko lékaře",
      })
      expect(returned.status).toBe(204)
      expect(await stateFor(id)).toMatchObject({
        progress: "RETURNED",
        canUpload: true,
        canRemove: false,
        upload: { status: "RETURNED", returnReason: "Chybí razítko lékaře" },
      })
      const mail = await latestEmailTo("ucastnik@example.com")
      expect(mail?.subject).toMatch(/Document returned|Dokument vrácen/)
      expect(mail?.subject).not.toContain("razítko")

      expect((await upload(id, png(), "image/png", "b.png")).status).toBe(204)
      expect(await stateFor(id)).toMatchObject({
        progress: "PENDING_REVIEW",
        upload: { status: "PENDING_REVIEW", returnReason: null },
      })
    })

    it("keeps the online upload on while a file exists and lets it be turned off otherwise", async () => {
      const id = await create()
      await upload(id, pdf(), "application/pdf", "a.pdf")
      const off = (acceptsUpload: boolean) =>
        send(`${documents()}/${id}`, organizer, "PUT", { name: "Bezinfekčnost", acceptsUpload })
      const refused = await off(false)
      expect(refused.status).toBe(409)
      expect(((await refused.json()) as { code: string }).code).toBe("DOCUMENT_UPLOAD_IN_USE")
      expect((await list())[0]).toMatchObject({ acceptsUpload: true, uploadedCount: 1 })

      await send(`${mine()}/${id}/file`, participant, "DELETE")
      expect((await off(false)).status).toBe(204)
      expect((await list())[0]).toMatchObject({ acceptsUpload: false, uploadedCount: 0 })
    })

    it("lets the organizer delete the file in any state, and the document is outstanding again", async () => {
      const id = await create()
      expect((await send(`${ofApplication()}/${id}/file`, organizer, "DELETE")).status).toBe(403)
      for (const decide of [
        () => undefined,
        () => send(`${ofApplication()}/${id}/accept`, organizer, "POST"),
      ]) {
        const upload = await multipart(`${mine()}/${id}/file`, participant, "PUT", "file", {
          data: pdf(),
          type: "application/pdf",
          name: "potvrzeni.pdf",
        })
        expect(upload.status).toBeLessThan(300)
        await decide()
        expect((await send(`${ofApplication()}/${id}/file`, organizer, "DELETE")).status).toBe(204)
        const state = await stateFor(id)
        expect(state.upload).toBeNull()
        expect(state.progress).toBe("MISSING")
      }
    })

    it("decides one file at a time: a decision made first wins", async () => {
      const id = await create()
      await upload(id, pdf(), "application/pdf", "a.pdf")
      const results = await Promise.all([
        send(`${ofApplication()}/${id}/accept`, organizer, "POST"),
        send(`${ofApplication()}/${id}/return`, organizer, "POST", { reason: "Nečitelné" }),
      ])
      expect(results.map(({ status }) => status).sort()).toEqual([204, 409])
    })
  })
})
