import { expect, test } from "@playwright/test"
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
    await page.getByRole("link", { name: "Record payment" }).first().click()
    await page.getByRole("button", { name: "Record payment for the term" }).first().click()
    const dialog = page.getByRole("dialog")
    const paymentHeight = await dialog.evaluate((element) => element.offsetHeight)
    await dialog.getByRole("radio", { name: "Refund", exact: true }).check()
    await expect(dialog.getByRole("heading", { name: "Record refund" })).toBeVisible()
    expect(await dialog.evaluate((element) => element.offsetHeight)).toBe(paymentHeight)
    await dialog.getByRole("radio", { name: "Payment", exact: true }).check()
    await page.getByLabel("Record another amount").check()
    await dialog.getByRole("textbox", { name: /^Amount/ }).fill("1")
    await dialog.getByRole("button", { name: /Record payment/ }).click()
    await expect(dialog).not.toBeVisible()
    await expect(
      page
        .getByRole("listitem")
        .filter({ hasText: /Recorded by/ })
        .last(),
    ).toBeVisible()
  })
})
