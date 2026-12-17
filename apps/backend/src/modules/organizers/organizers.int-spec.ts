// US-11: inviting, accepting and removing further organizers of an organization.
import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type List = {
  members: { userId: string; name: string; email: string }[]
  invitations: { id: string; email: string }[]
}

/** The token of the newest invitation the server printed for the address (console mail only). */
async function invitationToken(email: string): Promise<string> {
  const pattern = new RegExp(`Invitation for ${email}: \\S+token=([\\w-]+)`, "g")
  const deadline = Date.now() + 5000
  for (;;) {
    const found = [...readFileSync(process.env.TEST_MAIL_LOG!, "utf8").matchAll(pattern)].pop()
    if (found) return found[1]!
    if (Date.now() > deadline) throw new Error(`No invitation link for ${email}`)
    await new Promise((wait) => setTimeout(wait, 100))
  }
}

describe("organizers of an organization (integration)", () => {
  let prisma: PrismaService
  let cookie: string
  let foreignCookie: string
  let organizationId: string
  let ownerId: string
  let base: string

  const request = (
    path: string,
    method = "GET",
    body?: unknown,
    auth: string | null = cookie,
  ): Promise<Response> =>
    fetch(api(path), {
      method,
      headers: {
        "Content-Type": "application/json",
        Origin: process.env.FRONTEND_URL ?? "http://localhost:3050",
        ...(auth ? { Cookie: auth } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  const invite = (email: string, auth = cookie): Promise<Response> =>
    request(`${base}/invitations`, "POST", { email }, auth)
  const list = async (): Promise<List> => (await request(`${base}/members`)).json() as Promise<List>
  const accept = (token: string, name = "Tomáš Beneš"): Promise<Response> =>
    request("/public/invitations/accept", "POST", { token, name, password: "password123" }, null)
  const lookup = (token: string): Promise<Response> =>
    request("/public/invitations/lookup", "POST", { token }, null)
  const codeOf = async (response: Response): Promise<string> =>
    ((await response.json()) as { code: string }).code

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    cookie = await signIn("organizator@example.com", "password1")
    foreignCookie = await signIn("organizator2@example.com", "password2")
    const owner = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
      include: { memberships: true },
    })
    ownerId = owner.id
    organizationId = owner.memberships[0]!.organizationId
    base = `/organizer/organizations/${organizationId}`
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("refuses an e-mail with an account of any type, whatever its case", async () => {
    for (const email of ["Organizator2@Example.com", "ucastnik@example.com"]) {
      const response = await invite(email)
      expect(response.status).toBe(409)
      expect(await codeOf(response)).toBe("EMAIL_ALREADY_REGISTERED")
    }
  })

  it("keeps one pending invitation per e-mail and can cancel it", async () => {
    const created = await invite("Cancelled@example.com")
    expect(created.status).toBe(201)
    const { id } = (await created.json()) as { id: string }
    const token = await invitationToken("cancelled@example.com")
    expect(await codeOf(await invite("cancelled@EXAMPLE.com"))).toBe("INVITATION_ALREADY_SENT")
    expect((await list()).invitations).toEqual([{ id, email: "cancelled@example.com" }])
    // Only the hash of the token is stored.
    const stored = await prisma.organizationInvitation.findUniqueOrThrow({ where: { id } })
    expect(stored.tokenHash).not.toContain(token)

    expect((await request(`${base}/invitations/${id}`, "DELETE")).status).toBe(204)
    expect((await list()).invitations).toEqual([])
    expect((await lookup(token)).status).toBe(410)
    const late = await accept(token)
    expect(late.status).toBe(410)
    expect(await codeOf(late)).toBe("INVITATION_INVALID")
    expect((await lookup("made-up")).status).toBe(410)
  })

  it("creates the account and membership once, and removal ends the access at once", async () => {
    await invite("colleague@example.com")
    const token = await invitationToken("colleague@example.com")
    expect(await (await lookup(token)).json()).toMatchObject({ email: "colleague@example.com" })

    const both = await Promise.all([accept(token), accept(token)])
    expect(both.map(({ status }) => status).sort()).toEqual([204, 410])
    expect((await accept(token)).status).toBe(410)

    const colleague = await signIn("colleague@example.com", "password123")
    const events = await request("/organizer/events", "GET", undefined, colleague)
    expect(events.status).toBe(200)
    expect((await request(`${base}/members`, "GET", undefined, colleague)).status).toBe(200)
    const { members } = await list()
    const added = members.find(({ email }) => email === "colleague@example.com")!
    expect(added.name).toBe("Tomáš Beneš")

    const term = await prisma.applicationTerm.findFirstOrThrow({
      where: { organizationId, status: "CONFIRMED" },
    })
    const history = `/organizer/applications/${term.applicationId}`
    const paid = await request(
      `${history}/payments`,
      "POST",
      { requestId: randomUUID(), amountCzk: 1, termId: term.termId },
      colleague,
    )
    expect(paid.status).toBe(204)

    const self = await request(`${base}/members/${ownerId}`, "DELETE")
    expect(self.status).toBe(409)
    expect(await codeOf(self)).toBe("CANNOT_REMOVE_YOURSELF")

    expect((await request(`${base}/members/${added.userId}`, "DELETE")).status).toBe(204)
    // The very next request of the still signed-in colleague.
    expect((await request(`${base}/members`, "GET", undefined, colleague)).status).toBe(403)
    expect((await list()).members.map(({ userId }) => userId)).not.toContain(added.userId)
    // The history keeps the name of the removed organizer.
    const entries = (await (await request(`${history}/history`)).json()) as { author: string }[]
    expect(entries.map(({ author }) => author)).toContain("Tomáš Beneš")
  })

  it("answers 401 without a session and 403 for a foreign organization", async () => {
    expect((await request(`${base}/members`, "GET", undefined, null)).status).toBe(401)
    expect((await request(`${base}/members`, "GET", undefined, foreignCookie)).status).toBe(403)
    expect((await invite("someone@example.com", foreignCookie)).status).toBe(403)
    const removal = await request(`${base}/members/${ownerId}`, "DELETE", undefined, foreignCookie)
    expect(removal.status).toBe(403)
  })
})
