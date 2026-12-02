import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import type { Page } from "@playwright/test"
import pg from "pg"
import { e2eDatabaseUrl, mailLogPath } from "../../scripts/database-url.mjs"

/**
 * The newest sign-in token e-mailed to `to` that can still be used. The backend stores only a
 * hash of it (`magic-link:` + SHA-256 in base64url, magicLinkIdentifier in the backend), so the
 * token comes from the link in the e-mail log (tests/support/mail.ts) and the database tells which
 * link is unspent. Waits briefly: the server prints the e-mail after it has answered.
 */
export async function latestMagicLinkToken(to: string, waitMs = 10_000): Promise<string> {
  const client = new pg.Client({ connectionString: e2eDatabaseUrl() })
  await client.connect()
  try {
    const deadline = Date.now() + waitMs
    for (;;) {
      for (const token of (await mailedTokens(to)).reverse()) {
        const identifier = `magic-link:${createHash("sha256").update(token).digest("base64url")}`
        const { rowCount } = await client.query(
          `SELECT 1 FROM verification WHERE identifier = $1 AND "expiresAt" > now()`,
          [identifier],
        )
        if (rowCount) return token
      }
      if (Date.now() > deadline) throw new Error(`No usable sign-in link was e-mailed to ${to}.`)
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  } finally {
    await client.end()
  }
}

/** Tokens of the sign-in links e-mailed to `to`, oldest first. */
async function mailedTokens(to: string): Promise<string[]> {
  const log = await readFile(mailLogPath, "utf8")
  return log
    .split("====== Email Sent ======")
    .filter((block) => block.match(/To: (\S+)/)?.[1] === to)
    .flatMap((block) => [...block.matchAll(/Link: (\S+)/g)].map(([, link]) => new URL(link)))
    .filter((url) => url.pathname.endsWith("/participant/magic-link"))
    .map((url) => url.searchParams.get("token") ?? "")
}

/**
 * Asks for a sign-in link the way a participant does: „No password?“ on the sign-in card turns it
 * into the link request in the same card. The labels follow the UI language.
 */
export async function requestSignInLink(
  page: Page,
  email: string,
  labels = { noPassword: "No password?", send: "Send sign-in link" },
) {
  await page.goto("/participant/login")
  await page.getByRole("button", { name: labels.noPassword }).click()
  await page.getByLabel("E-mail").fill(email)
  await page.getByRole("button", { name: labels.send }).click()
}
