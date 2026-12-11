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
    await page.getByLabel("Record another amount").check()
    await page
      .getByRole("dialog")
      .getByRole("textbox", { name: /^Amount/ })
      .fill("1")
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Record payment/ })
      .click()
    await expect(page.getByRole("dialog")).not.toBeVisible()
    await expect(page.getByText(/^Payment recorded: CZK\s1$/)).toBeVisible()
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
