import { randomUUID } from "node:crypto"
import { expect, test, type Page } from "@playwright/test"
import { ORGANIZER } from "./support/accounts"
import { openEventList, signIn } from "./support/auth"

const backend = `http://localhost:${process.env.E2E_BACKEND_PORT ?? 4190}/api`

async function importUnmatchedPayment(page: Page) {
  const match = /\/events\/([^/]+)\/applications\/([^/]+)/.exec(new URL(page.url()).pathname)
  if (!match) throw new Error("Missing application in the payment route")
  const [, eventId, applicationId] = match
  const application = await page.request.get(`${backend}/organizer/applications/${applicationId}/payments`)
  await expect(application).toBeOK()
  const { variableSymbol } = (await application.json()) as { variableSymbol: string }
  const date = new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague" }).format(new Date())
  const response = await page.request.post(`${backend}/organizer/events/${eventId}/bank-statements`, {
    headers: { "Content-Type": "text/csv" },
    data: `ID operace;Datum;Objem;VS\n${randomUUID()};${date};1,50;${variableSymbol}`,
  })
  await expect(response).toBeOK()
  expect(await response.json()).toMatchObject({ matchedCount: 0, unmatchedCount: 1 })
  return async () => {
    const unmatched = await page.request.get(`${backend}/organizer/events/${eventId}/bank-transactions/unmatched`)
    await expect(unmatched).toBeOK()
    expect(await unmatched.json()).toEqual({ transactions: [] })
  }
}

test.describe("Payments", () => {
  test("organizer sees an application in the list and records a payment", async ({ page }) => {
    await signIn(page, "organizer", ORGANIZER)
    await openEventList(page)
    await page.goto("/organizer/events")
    await page.getByRole("link", { name: /Letní kemp 2027(?! – demo)/ }).click()
    await page
      .getByRole("navigation", { name: "Event sections" })
      .getByRole("link", { name: "Applications" })
      .click()
    await page.getByRole("combobox", { name: "Payment", exact: true }).click()
    await page.getByRole("option", { name: "Unpaid", exact: true }).click()
    await page.getByRole("link", { name: "Record payment" }).first().click()
    await expect(page.getByRole("button", { name: "Record payment for the term" }).first()).toBeVisible()
    const expectBankRowResolved = await importUnmatchedPayment(page)
    await page.getByRole("button", { name: "Record payment for the term" }).first().click()
    await page.getByLabel("Record another amount").check()
    await page
      .getByRole("dialog")
      .getByRole("textbox", { name: /^Amount/ })
      .fill("1")
    await expect(page.getByRole("checkbox", { name: "Mark as resolved" })).toBeChecked()
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Record payment/ })
      .click()
    await expect(page.getByRole("dialog")).not.toBeVisible()
    await expect(page.getByText(/bank statement payment.*was marked as resolved/)).toBeVisible()
    await expectBankRowResolved()
    await expect(
      page
        .getByRole("listitem")
        .filter({ hasText: /Recorded by/ })
        .last(),
    ).toBeVisible()

    await page
      .getByRole("navigation", { name: "Event sections" })
      .getByRole("link", { name: "Payments" })
      .click()
    await page
      .getByRole("link", { name: /^(Record payment|Application detail) / })
      .first()
      .click()
    await page.getByRole("link", { name: "Roommate wishes and stay" }).click()
    await page.getByRole("link", { name: "Back to the application" }).click()
    await expect(page.getByRole("link", { name: "Back to payments" })).toBeVisible()

    await page.getByRole("link", { name: "Health restriction", exact: true }).click()
    await page.getByRole("link", { name: "Back to application detail" }).click()
    await page.getByRole("link", { name: "Back to payments" }).click()
    await expect(page).toHaveURL(/\/payments$/)
  })
})
