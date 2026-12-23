import { readFileSync } from "node:fs"
import { PrismaService } from "@/core/prisma/prisma.service"
import { magicLinkIdentifier } from "@/shared/auth/magic-link/magic-link.shared"
import { restoreSeedSnapshot } from "./seed-snapshot"

/** URL of the built test server started in global-setup.ts, e.g. `api('/me')`. */
export function api(path: string): string {
  const baseUrl = process.env.TEST_API_URL
  if (!baseUrl) throw new Error("TEST_API_URL is not set — run via `pnpm backend test:int`.")
  return `${baseUrl}/api${path}`
}

/** Prisma connected to the test database (setup-env.ts points DATABASE_URL there). */
export async function connectTestPrisma(): Promise<PrismaService> {
  const prisma = new PrismaService()
  await prisma.$connect()
  return prisma
}

/** Waits until a query reaches a lock held by the test transaction. */
export async function waitForBlockedQuery(
  prisma: PrismaService,
  blockerPid: number,
  queryFragment: string,
): Promise<void> {
  const deadline = Date.now() + 5000
  while (Date.now() < deadline) {
    const [{ blocked }] = await prisma.$queryRaw<{ blocked: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM pg_stat_activity
        WHERE datname = current_database()
          AND query LIKE ${`%${queryFragment}%`}
          AND ${blockerPid} = ANY(pg_blocking_pids(pid))
      ) AS blocked`
    if (blocked) return
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error(`No query containing ${queryFragment} is waiting for the test transaction`)
}

/**
 * Puts the test database back to the regular seed: the same organizations,
 * organizers, events and applications as `pnpm dev` (CONTRIBUTING.md,
 * „Účty ze seedu“). The seed runs once in global-setup.ts; this restores
 * its copy (seed-snapshot.ts).
 */
export async function resetAndSeed(prisma: PrismaService): Promise<void> {
  await restoreSeedSnapshot(prisma)
}

/** Next free `Term.number` of an event — for tests that create terms straight through Prisma. */
export async function nextTermNumber(prisma: PrismaService, eventId: string): Promise<number> {
  const { _max } = await prisma.term.aggregate({ where: { eventId }, _max: { number: true } })
  return (_max.number ?? 0) + 1
}

/** Signs in via BetterAuth and returns the Cookie header for further requests. */
export async function signIn(email: string, password: string): Promise<string> {
  const response = await fetch(api("/auth/sign-in/email"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // BetterAuth checks the origin of cookie-based requests.
      Origin: process.env.FRONTEND_URL ?? "http://localhost:3050",
    },
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok) {
    throw new Error(`Sign-in as ${email} failed: ${response.status} ${await response.text()}`)
  }
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ")
}

/** What the console mailer printed for one e-mail (see `ConsoleMailerAdapter`). */
export type SentEmail = { to: string; subject: string; links: string[] }

/** Every e-mail sent to `to` so far, oldest first. */
export function allEmailsTo(to: string): SentEmail[] {
  const path = process.env.TEST_MAIL_LOG
  if (!path) throw new Error("TEST_MAIL_LOG is not set — run via `pnpm backend test:int`.")
  const blocks = readFileSync(path, "utf8").split("====== Email Sent ======").slice(1)
  return blocks
    .flatMap((block) => {
      const [, recipient, subject] = block.match(/To: (\S+)\s+Subject: ([^\n]*)/) ?? []
      if (!recipient) return []
      const links = [...block.matchAll(/Link: (\S+)/g)].map(([, link]) => link)
      return [{ to: recipient, subject: subject.trim(), links }]
    })
    .filter((mail) => mail.to === to)
}

/**
 * The newest e-mail sent to `to`, read from the copy of the server's console that
 * global-setup.ts keeps. Waits briefly: the server prints after it has answered.
 */
export async function latestEmailTo(to: string, waitMs = 5000): Promise<SentEmail | undefined> {
  const deadline = Date.now() + waitMs
  for (;;) {
    const matching = allEmailsTo(to)
    const found = matching[matching.length - 1]
    if (found || Date.now() > deadline) return found
    await new Promise((wait) => setTimeout(wait, 100))
  }
}

/** Whether the server has sent nothing to `to` (after a grace period for the log to catch up). */
export async function hasSentNothingTo(to: string): Promise<boolean> {
  return (await latestEmailTo(to, 500)) === undefined
}

/**
 * The newest sign-in token e-mailed to `to` that can still be used. Only its hash is in the
 * database (`magicLinkIdentifier`), so the token comes from the link in the e-mail; a link whose
 * row is gone (used or dropped) is skipped. Waits briefly: the server prints after it has answered.
 */
export async function latestMagicLinkToken(
  prisma: PrismaService,
  to: string,
  waitMs = 5000,
): Promise<string> {
  const deadline = Date.now() + waitMs
  for (;;) {
    const tokens = allEmailsTo(to)
      .flatMap((mail) => mail.links)
      .map((link) => new URL(link))
      .filter((url) => url.pathname.endsWith("/participant/magic-link"))
      .map((url) => url.searchParams.get("token") ?? "")
      .reverse()
    for (const token of tokens) {
      const identifier = magicLinkIdentifier(token)
      if (await prisma.verification.findFirst({ where: { identifier } })) return token
    }
    if (Date.now() > deadline) throw new Error(`No usable sign-in link was e-mailed to ${to}.`)
    await new Promise((wait) => setTimeout(wait, 100))
  }
}
