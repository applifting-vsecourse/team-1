import { createRequire } from "node:module"
import path from "node:path"

export const HERE = import.meta.dirname
export const REPO = path.resolve(HERE, "../../..")
export const FRONTEND_PORT = 3290
export const BACKEND_PORT = 4290
export const URL_FE = `http://localhost:${FRONTEND_PORT}`
export const API = `http://localhost:${BACKEND_PORT}/api`
export const { chromium } = createRequire(path.join(REPO, "apps/e2e/package.json"))("@playwright/test")

export const VIEWPORTS = {
  mobil: { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1280, height: 800 } },
}
/** Účty ze seedu (CONTRIBUTING.md). */
export const ACCOUNTS = {
  organizator: { email: "organizator@example.com", password: "password1" },
  zatez: { email: "stress-organizator@example.com", password: "password-stress" },
}
export async function newContext(browser, velikost, jazyk = "cs-CZ") {
  const context = await browser.newContext({ ...VIEWPORTS[velikost], locale: jazyk, timezoneId: "Europe/Prague" })
  context.setDefaultTimeout(10_000)
  return context
}
/** Přihlášení přes API, ať se nezapočítá do kroků úkolu. */
export async function signIn(context, ucet) {
  const res = await context.request.post(`${API}/auth/sign-in/email`, { data: ACCOUNTS[ucet], headers: { Origin: URL_FE } })
  if (!res.ok()) throw new Error(`Přihlášení ${ucet}: ${res.status()} ${await res.text()}`)
}
