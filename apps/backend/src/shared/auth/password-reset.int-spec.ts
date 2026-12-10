import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { PrismaService } from "@/core/prisma/prisma.service"
import {
  allEmailsTo,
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
const resetTokenNamespace = "reset-password:"
const storedResetTokenNamespace = "reset-password-sha256:"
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
      await prisma.verification.count({
        where: { identifier: { startsWith: storedResetTokenNamespace } },
      }),
    ).toBe(1)
    expect(
      await prisma.verification.count({
        where: { identifier: { startsWith: resetTokenNamespace } },
      }),
    ).toBe(0)
    expect(await latestEmailTo(email)).toBeDefined()
    for (const recipient of [participant, missing]) {
      expect(await hasSentNothingTo(recipient)).toBe(true)
    }
  })

  it("sends an approved 1-hour link, sets the password once and allows signing in", async () => {
    const user = await prisma.user.update({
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
    expect(token).toMatch(/^[a-zA-Z0-9]{24}$/)
    const row = await prisma.verification.findFirstOrThrow({
      where: { value: user.id, identifier: { startsWith: storedResetTokenNamespace } },
    })
    expect(row.identifier).toMatch(/^reset-password-sha256:[a-f0-9]{64}$/)
    expect(row.identifier).not.toContain(token)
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

  it("revokes other reset links for this user while preserving unrelated verifications", async () => {
    const email = "reset-multiple@example.com"
    const user = await prisma.user.update({
      where: { email: "organizator@example.com" },
      data: { email },
    })
    for (let count = 0; count < 2; count++) {
      expect((await post("request-password-reset", { email })).status).toBe(200)
    }
    const deadline = Date.now() + 5000
    while (allEmailsTo(email).length < 2 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    const links = allEmailsTo(email).map((mail) => mail.links[0])
    expect(links).toHaveLength(2)
    const token = (await follow(links[0])).searchParams.get("token")!
    expect((await follow(links[1])).searchParams.has("token")).toBe(true)

    await prisma.verification.create({
      data: {
        id: "separate-verification",
        identifier: "separate-verification",
        value: user.id,
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    })
    const otherEmail = "reset-other-user@example.com"
    await prisma.user.update({
      where: { email: "organizator2@example.com" },
      data: { email: otherEmail },
    })
    expect((await post("request-password-reset", { email: otherEmail })).status).toBe(200)
    const otherLink = (await latestEmailTo(otherEmail))!.links[0]

    expect((await post("reset-password", { token, newPassword })).ok).toBe(true)
    expect((await follow(links[1])).searchParams.get("error")).toBe("INVALID_TOKEN")
    expect((await follow(otherLink)).searchParams.has("token")).toBe(true)
    expect(
      await prisma.verification.findUnique({ where: { id: "separate-verification" } }),
    ).not.toBeNull()
  })

  it("preserves previously issued links while migrating their identifiers", async () => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator2@example.com" },
    })
    const token = "synthetic-legacy-reset-token"
    const rawIdentifier = `${resetTokenNamespace}${token}`
    const id = "legacy-password-reset-verification"
    const expiresAt = new Date(Date.now() + 3_600_000)
    await prisma.verification.create({
      data: {
        id,
        identifier: rawIdentifier,
        value: user.id,
        expiresAt,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    })
    const migration = readFileSync(
      resolve(
        __dirname,
        "../../../prisma/migrations/20261210180100_hash_password_reset_identifiers/migration.sql",
      ),
      "utf8",
    )
    await prisma.$executeRawUnsafe(migration)
    const migrated = await prisma.verification.findUniqueOrThrow({ where: { id } })
    expect(migrated.identifier).toBe(
      "reset-password-sha256:690497e9414ffc85e9ca3ca09768137e8c7aa16859fee07078504ed87e763b19",
    )
    expect(migrated.expiresAt).toEqual(expiresAt)
    const link = new URL(api(`/auth/reset-password/${token}`))
    link.searchParams.set("callbackURL", `${frontend}/reset-password`)
    expect((await follow(link.toString())).searchParams.get("token")).toBe(token)
    expect((await post("reset-password", { token, newPassword })).ok).toBe(true)
  })

  it("redirects expired and unknown tokens to the same error screen", async () => {
    const email = "reset-expired@example.com"
    const user = await prisma.user.update({
      where: { email: "organizator2@example.com" },
      data: { email },
    })
    await post("request-password-reset", { email })
    const mail = await latestEmailTo(email)
    const token = (await follow(mail!.links[0])).searchParams.get("token")!
    const expired = await prisma.verification.updateMany({
      where: { value: user.id, identifier: { startsWith: storedResetTokenNamespace } },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })
    expect(expired.count).toBe(1)
    for (const candidate of [token, "unknown-token"]) {
      const link = new URL(api(`/auth/reset-password/${candidate}`))
      link.searchParams.set("callbackURL", `${frontend}/reset-password`)
      expect((await follow(link.toString())).href).toBe(
        `${frontend}/reset-password?error=INVALID_TOKEN`,
      )
    }
  })
})
