// Inviting, accepting and removing further organizers of an organization.
import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import {
  api,
  connectTestPrisma,
  latestEmailTo,
  resetAndSeed,
  signIn,
} from "@/test/integration/test-api"

type List = {
  members: { userId: string; name: string; email: string }[]
  invitations: { id: string; email: string }[]
}

/** The token in the link of the newest e-mail the server sent to the address (console mail only). */
async function invitationToken(email: string): Promise<string> {
  const mail = await latestEmailTo(email)
  const link = mail?.links.find((href) => href.includes("/organizer/invitation?token="))
  if (!link) throw new Error(`No invitation link for ${email}`)
  return new URL(link).searchParams.get("token")!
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

  it("refuses participants and organizers who already belong to an organization, whatever its case", async () => {
    for (const email of ["Organizator2@Example.com", "ucastnik@example.com"]) {
      const response = await invite(email)
      expect(response.status).toBe(409)
      expect(await codeOf(response)).toBe("EMAIL_ALREADY_REGISTERED")
    }
  })

  it("e-mails the link in the language of the inviter's screen", async () => {
    const response = await fetch(api(`${base}/invitations`), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: process.env.FRONTEND_URL ?? "http://localhost:3050",
        "Accept-Language": "cs",
        Cookie: cookie,
      },
      body: JSON.stringify({ email: "cesky@example.com" }),
    })
    expect(response.status).toBe(201)
    const mail = await latestEmailTo("cesky@example.com")
    expect(mail?.subject).toMatch(/^Pozvánka do organizace /)
    expect(mail?.links.some((link) => link.includes("/organizer/invitation?token="))).toBe(true)

    await invite("english@example.com")
    expect((await latestEmailTo("english@example.com"))?.subject).toMatch(
      /^Invitation to the organisation /,
    )
  })

  it("matches the e-mail exactly: an underscore is not a wildcard", async () => {
    await prisma.user.create({
      data: {
        id: randomUUID(),
        email: "jan.novak@example.com",
        name: "Jan Novák",
        emailVerified: true,
        accountType: "PARTICIPANT",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    })
    expect((await invite("jan_novak@example.com")).status).toBe(201)
    expect(await codeOf(await invite("jan.novak@example.com"))).toBe("EMAIL_ALREADY_REGISTERED")
  })

  it("treats a link as no longer valid once its e-mail has an account", async () => {
    await invite("late@example.com")
    const token = await invitationToken("late@example.com")
    expect((await lookup(token)).status).toBe(200)
    await prisma.user.create({
      data: {
        id: randomUUID(),
        email: "late@example.com",
        name: "Late Comer",
        emailVerified: true,
        accountType: "PARTICIPANT",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    })

    for (const attempt of [lookup(token), accept(token)]) {
      const response = await attempt
      expect(response.status).toBe(410)
      expect(await codeOf(response)).toBe("INVITATION_INVALID")
    }
  })

  it("keeps one pending invitation per e-mail and can cancel it", async () => {
    const created = await invite("Cancelled@example.com")
    expect(created.status).toBe(201)
    const { id } = (await created.json()) as { id: string }
    const token = await invitationToken("cancelled@example.com")
    expect(await codeOf(await invite("cancelled@EXAMPLE.com"))).toBe("INVITATION_ALREADY_SENT")
    expect((await list()).invitations).toContainEqual({ id, email: "cancelled@example.com" })
    // Only the hash of the token is stored.
    const stored = await prisma.organizationInvitation.findUniqueOrThrow({ where: { id } })
    expect(stored.tokenHash).not.toContain(token)

    expect((await request(`${base}/invitations/${id}`, "DELETE")).status).toBe(204)
    expect((await list()).invitations.map((item) => item.id)).not.toContain(id)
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

    // A later change of the sign-in e-mail must not hide that the account came from an invitation.
    await prisma.user.update({
      where: { id: added.userId },
      data: { email: "renamed@example.com" },
    })
    expect((await request(`${base}/members/${added.userId}`, "DELETE")).status).toBe(204)
    // The very next request of the still signed-in colleague.
    expect((await request(`${base}/members`, "GET", undefined, colleague)).status).toBe(403)
    // The removed organizer is told so, whereas an organizer who has simply not set up an
    // organization yet is not.
    const me = (cookieOf: string): Promise<unknown> =>
      request("/me", "GET", undefined, cookieOf).then((response) => response.json())
    expect(await me(colleague)).toMatchObject({ organizations: [], hasLostAccess: true })
    expect(await me(cookie)).toMatchObject({ hasLostAccess: false })
    expect((await list()).members.map(({ userId }) => userId)).not.toContain(added.userId)
    // The history keeps the name of the removed organizer.
    const { items } = (await (await request(`${history}/history`)).json()) as {
      items: { author: string }[]
    }
    expect(items.map(({ author }) => author)).toContain("Tomáš Beneš")

    expect((await invite("renamed@example.com")).status).toBe(201)
    const again = await invitationToken("renamed@example.com")
    expect(await (await lookup(again)).json()).toMatchObject({ existingAccount: true })
    const join = (auth: string | null): Promise<Response> =>
      request("/public/invitations/join", "POST", { token: again }, auth)
    expect((await join(null)).status).toBe(401)
    expect((await join(foreignCookie)).status).toBe(410)
    expect((await accept(again)).status).toBe(410)
    const accepted = await Promise.all([join(colleague), join(colleague)])
    expect(accepted.map((item) => item.status).sort()).toEqual([204, 410])
    expect((await list()).members).toContainEqual({ ...added, email: "renamed@example.com" })
    expect(await me(colleague)).toMatchObject({ hasLostAccess: false })
    expect((await request(`${base}/members`, "GET", undefined, colleague)).status).toBe(200)
  })

  it("answers 401 without a session and 403 for a foreign organization", async () => {
    expect((await request(`${base}/members`, "GET", undefined, null)).status).toBe(401)
    expect((await request(`${base}/members`, "GET", undefined, foreignCookie)).status).toBe(403)
    expect((await invite("someone@example.com", foreignCookie)).status).toBe(403)
    const removal = await request(`${base}/members/${ownerId}`, "DELETE", undefined, foreignCookie)
    expect(removal.status).toBe(403)
    expect(await codeOf(removal)).toBe("FORBIDDEN")
  })

  it("refuses to cancel an invitation of another organization", async () => {
    const created = await invite("foreign-cancel@example.com")
    const { id } = (await created.json()) as { id: string }
    const foreign = await prisma.organizationMember.findFirstOrThrow({
      where: { user: { email: "organizator2@example.com" } },
    })
    const response = await request(
      `/organizer/organizations/${foreign.organizationId}/invitations/${id}`,
      "DELETE",
      undefined,
      foreignCookie,
    )
    expect(response.status).toBe(403)
    expect(await codeOf(response)).toBe("FORBIDDEN")
    expect((await list()).invitations.map((item) => item.id)).toContain(id)
    expect((await request(`${base}/invitations/${randomUUID()}`, "DELETE")).status).toBe(403)
  })

  it("refuses to remove someone who is not a member of the organization", async () => {
    const stranger = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator2@example.com" },
    })
    for (const userId of [stranger.id, randomUUID()]) {
      expect((await request(`${base}/members/${userId}`, "DELETE")).status).toBe(403)
    }
    expect(
      await prisma.organizationMember.count({ where: { userId: stranger.id } }),
    ).toBeGreaterThan(0)
  })
  it("tells the founder as well when an invited colleague removes them", async () => {
    await invite("successor@example.com")
    await accept(await invitationToken("successor@example.com"))
    const successor = await signIn("successor@example.com", "password123")
    expect(
      (await request(`${base}/members/${ownerId}`, "DELETE", undefined, successor)).status,
    ).toBe(204)
    const founder = await (await request("/me")).json()
    expect(founder).toMatchObject({ organizations: [], hasLostAccess: true })
  })
})
