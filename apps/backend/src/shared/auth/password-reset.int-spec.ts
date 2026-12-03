import { PrismaService } from "@/core/prisma/prisma.service"
import {
  api,
  connectTestPrisma,
  hasSentNothingTo,
  latestEmailTo,
  resetAndSeed,
  signIn,
} from "@/test/integration/test-api"

const frontend = process.env.FRONTEND_URL ?? "http://localhost:3050"
const organizer = "reset-organizer@example.com"
const participant = "reset-participant@example.com"
const missing = "missing-organizer@example.com"
const resetSubject = "Obnova hesla do Togeny"
const newPassword = "new-password-123"

function post(path: string, body: Record<string, string>): Promise<Response> {
  return fetch(api(`/auth/${path}`), {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: frontend },
    body: JSON.stringify(body),
  })
}

async function follow(link: string): Promise<URL> {
  const response = await fetch(link, { redirect: "manual" })
  expect(response.status).toBe(302)
  return new URL(response.headers.get("location")!)
}

describe("organizer password reset (integration)", () => {
  let prisma: PrismaService

  beforeAll(async () => {
    prisma = await connectTestPrisma()
  })

  beforeEach(async () => {
    await resetAndSeed(prisma)
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("answers identically for an organizer, a participant and an unknown e-mail", async () => {
    const email = "reset-eligible@example.com"
    await prisma.user.update({ where: { email: "organizator2@example.com" }, data: { email } })
    await prisma.user.update({
      where: { email: "ucastnik@example.com" },
      data: { email: participant },
    })
    const known = await post("request-password-reset", { email })
    const outsideScope = await post("request-password-reset", { email: participant })
    const unknown = await post("request-password-reset", { email: missing })

    expect(known.status).toBe(200)
    expect(outsideScope.status).toBe(known.status)
    expect(unknown.status).toBe(known.status)
    const expected = await known.json()
    expect(await outsideScope.json()).toEqual(expected)
    expect(await unknown.json()).toEqual(expected)
    expect(
      await prisma.verification.count({ where: { identifier: { startsWith: "reset-password:" } } }),
    ).toBe(1)
    expect(await latestEmailTo(email)).toBeDefined()
    for (const recipient of [participant, missing]) {
      expect(await hasSentNothingTo(recipient)).toBe(true)
    }
  })

  it("sends an approved 1-hour link, sets the password once and allows signing in", async () => {
    await prisma.user.update({
      where: { email: "organizator@example.com" },
      data: { email: organizer, locale: "cs" },
    })
    const previousSession = await signIn(organizer, "password1")
    const requestedAt = Date.now()
    const request = await post("request-password-reset", { email: organizer })
    expect(request.status).toBe(200)
    const mail = await latestEmailTo(organizer)
    expect(mail?.subject).toBe(resetSubject)
    const link = mail!.links[0]
    const target = await follow(link)
    expect(`${target.origin}${target.pathname}`).toBe(`${frontend}/reset-password`)
    const token = target.searchParams.get("token")!
    expect(token).toBeTruthy()
    const row = await prisma.verification.findFirstOrThrow({
      where: { identifier: `reset-password:${token}` },
    })
    expect(row.expiresAt.getTime()).toBeGreaterThanOrEqual(requestedAt + 3_600_000)
    expect(row.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 3_600_000)

    expect((await post("reset-password", { token, newPassword: "short" })).ok).toBe(false)
    expect((await post("reset-password", { token, newPassword })).ok).toBe(true)
    expect((await post("reset-password", { token, newPassword })).ok).toBe(false)
    expect((await follow(link)).searchParams.get("error")).toBe("INVALID_TOKEN")
    expect((await post("sign-in/email", { email: organizer, password: "password1" })).status).toBe(
      401,
    )
    const previousMe = await fetch(api("/me"), { headers: { Cookie: previousSession } })
    expect(previousMe.status).toBe(401)
    const cookie = await signIn(organizer, newPassword)
    const me = await fetch(api("/me"), { headers: { Cookie: cookie } })
    expect(await me.json()).toMatchObject({ accountType: "ORGANIZER", email: organizer })
  })

  it("verifies an organizer's e-mail only after a successful password reset", async () => {
    const email = "reset-unverified@example.com"
    await prisma.user.update({
      where: { email: "organizator@example.com" },
      data: { email, emailVerified: false },
    })
    expect((await post("request-password-reset", { email })).status).toBe(200)
    const mail = await latestEmailTo(email)
    const token = (await follow(mail!.links[0])).searchParams.get("token")!
    expect((await post("sign-in/email", { email, password: "password1" })).status).toBe(403)

    expect((await post("reset-password", { token, newPassword })).ok).toBe(true)
    const cookie = await signIn(email, newPassword)
    expect((await fetch(api("/me"), { headers: { Cookie: cookie } })).status).toBe(200)
  })

  it("redirects expired and unknown tokens to the same error screen", async () => {
    await post("request-password-reset", { email: "organizator2@example.com" })
    const row = await prisma.verification.findFirstOrThrow({
      where: { identifier: { startsWith: "reset-password:" } },
    })
    await prisma.verification.update({
      where: { id: row.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })
    for (const token of [row.identifier.slice("reset-password:".length), "unknown-token"]) {
      const link = new URL(api(`/auth/reset-password/${token}`))
      link.searchParams.set("callbackURL", `${frontend}/reset-password`)
      expect((await follow(link.toString())).href).toBe(
        `${frontend}/reset-password?error=INVALID_TOKEN`,
      )
    }
  })
})
