import { randomUUID } from "node:crypto"
import { expect, test, type Page } from "@playwright/test"
import { ORGANIZER } from "./support/accounts"
import { openEventList, signIn } from "./support/auth"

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
    await page
      .getByRole("link", { name: /^Application detail · / })
      .first()
      .click()
    const desktopViewport = page.viewportSize() ?? { width: 1280, height: 720 }
    await page.setViewportSize({ width: 360, height: 800 })
    await page.getByRole("button", { name: "Record payment for the term" }).first().click()
    const dialog = page.getByRole("dialog", { name: "Record payment" })
    await dialog.getByLabel("Record another amount").check()
    const amount = dialog.getByRole("textbox", { name: /^Amount/ })
    await amount.fill("2147483647")

    const previewLabel = dialog.getByText("After saving, overpayment", { exact: true })
    const previewAmount = dialog.getByText(/^CZK\s2,147,\d{3},\d{3}$/)
    await previewAmount.scrollIntoViewIfNeeded()
    await expect(previewAmount).toBeInViewport({ ratio: 1 })
    await expect
      .poll(async () => {
        const [label, value] = await Promise.all([
          previewLabel.boundingBox(),
          previewAmount.boundingBox(),
        ])
        return label !== null && value !== null && value.y >= label.y + label.height
      })
      .toBe(true)
    await expect
      .poll(() => dialog.evaluate((element) => element.scrollWidth - element.clientWidth))
      .toBe(0)

    await page.setViewportSize(desktopViewport)
    await amount.fill("7654321")
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Record payment/ })
      .click()
    await expect(page.getByRole("dialog")).not.toBeVisible()
    await expect(page.getByText(/^Payment recorded: CZK\s7,654,321$/)).toBeVisible()
    await expect(
      page
        .getByRole("listitem")
        .filter({ hasText: /Recorded by/ })
        .last(),
    ).toBeVisible()

    const amounts = page.locator("#payments dd").filter({ hasText: /CZK\s\d,\d{3},\d{3}/ })
    for (const viewport of [{ width: 360, height: 800 }, desktopViewport]) {
      await page.setViewportSize(viewport)
      await expect.poll(() => amounts.count()).toBeGreaterThanOrEqual(2)
      const termSummary = page.locator("#payments section dl").filter({ hasText: /CZK\s7,654,321/ })
      await expect
        .poll(() =>
          termSummary.evaluate((list) => {
            const rows = Array.from(list.children, (item) => item.getBoundingClientRect().top)
            return new Set(rows).size
          }),
        )
        .not.toBe(2)
      await expect
        .poll(() =>
          amounts.evaluateAll((items) =>
            items.every((item) => item.scrollWidth <= item.clientWidth),
          ),
        )
        .toBe(true)
    }

    await page
      .getByRole("navigation", { name: "Event sections" })
      .getByRole("link", { name: "Payments" })
      .click()
    // The row leads to the application; its name is the keyboard path.
    await page
      .getByRole("list", { name: "Payments by application and term" })
      .getByRole("link")
      .first()
      .press("Enter")
    await expect(page.getByRole("heading", { name: "Payments", exact: true })).toBeInViewport()
    await page.getByRole("link", { name: "Roommate wishes and stay" }).click()
    await page.getByRole("link", { name: "Back to the application" }).click()
    await expect(page.getByRole("link", { name: "Back to payments" })).toBeVisible()

    await page.getByRole("link", { name: "Health restriction", exact: true }).click()
    await page.getByRole("link", { name: "Back to application detail" }).click()
    await page.getByRole("link", { name: "Back to payments" }).click()
    await expect(page).toHaveURL(/\/payments$/)
  })
})

const backend = `http://localhost:${process.env.E2E_BACKEND_PORT ?? 4190}/api`

async function importUnmatchedPayment(page: Page) {
  const match = /\/events\/([^/]+)\/applications\/([^/]+)/.exec(new URL(page.url()).pathname)
  if (!match) throw new Error("Missing application in the payment route")
  const [, eventId, applicationId] = match
  const application = await page.request.get(
    `${backend}/organizer/applications/${applicationId}/payments`,
  )
  await expect(application).toBeOK()
  const { variableSymbol } = (await application.json()) as { variableSymbol: string }
  const date = new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague" }).format(new Date())
  const externalId = randomUUID()
  const payer = `E2E payer ${externalId}`
  const response = await page.request.post(
    `${backend}/organizer/events/${eventId}/bank-statements`,
    {
      headers: { "Content-Type": "text/csv" },
      data: `ID operace;Datum;Objem;VS;Název protiúčtu\n${externalId};${date};1,50;${variableSymbol};${payer}`,
    },
  )
  await expect(response).toBeOK()
  expect(await response.json()).toMatchObject({ matchedCount: 0, unmatchedCount: 1 })

  const unmatchedRows = async () => {
    const response = await page.request.get(
      `${backend}/organizer/events/${eventId}/bank-transactions/unmatched`,
    )
    await expect(response).toBeOK()
    const { transactions } = (await response.json()) as {
      transactions: { id: string; counterpartyName: string | null }[]
    }
    return transactions
  }
  const row = (await unmatchedRows()).find(({ counterpartyName }) => counterpartyName === payer)
  if (!row) throw new Error("Missing imported synthetic bank transaction")
  return async () => expect((await unmatchedRows()).some(({ id }) => id === row.id)).toBe(false)
}

test("organizer resolves an unmatched statement payment when recording a receipt", async ({
  page,
}) => {
  await signIn(page, "organizer", ORGANIZER)
  await openEventList(page)
  await page.getByRole("link", { name: /Letní kemp 2027 – demo/ }).click()
  await page
    .getByRole("navigation", { name: "Event sections" })
    .getByRole("link", { name: "Applications" })
    .click()
  await page.getByRole("combobox", { name: "Payment", exact: true }).click()
  await page.getByRole("option", { name: "Unpaid", exact: true }).click()
  await page
    .getByRole("link", { name: /^Application detail · / })
    .first()
    .click()
  const recordTerm = page.getByRole("button", { name: "Record payment for the term" }).first()
  await expect(recordTerm).toBeVisible()
  const expectBankRowResolved = await importUnmatchedPayment(page)
  await recordTerm.click()
  const dialog = page.getByRole("dialog", { name: "Record payment" })
  await dialog.getByLabel("Record another amount").check()
  await dialog.getByRole("textbox", { name: /^Amount/ }).fill("1")
  await expect(dialog.getByRole("checkbox", { name: "Mark as resolved" })).toBeChecked()
  await dialog.getByRole("button", { name: "Record payment" }).click()
  await expect(page.getByText(/bank statement payment.*was marked as resolved/)).toBeVisible()
  await expectBankRowResolved()
})
