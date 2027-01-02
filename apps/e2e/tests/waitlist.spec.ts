import { expect, test } from "@playwright/test"
import { ORGANIZER } from "./support/accounts"
import { openEventList, signIn } from "./support/auth"

// US-30: the seeded full demo camp has waitlisted applicants; the organizer sees them in order.
test.describe("Waitlist", () => {
  test("organizer opens the waitlist and sees the waitlisted applicants in order", async ({
    page,
  }) => {
    await signIn(page, "organizer", ORGANIZER)
    await openEventList(page)
    await page.getByRole("link", { name: /Letní kemp 2027 – demo/ }).click()
    await page
      .getByRole("navigation", { name: "Event sections" })
      .getByRole("link", { name: "Applications" })
      .click()

    // The occupancy page links to the same filter; the status filter is what the waitlist view needs.
    await page.goto(`${page.url()}?status=WAITLISTED`)
    await expect(page.getByText(/not a confirmed place/)).toBeVisible()
    await expect(page.getByText(/Waitlisted · 1$/).first()).toBeVisible()
    const second = page
      .getByRole("listitem")
      .filter({ hasText: /Waitlisted · 2/ })
      .first()
    await second.getByRole("link").click()
    await expect(page).toHaveURL(/#terms$/)
    await page.getByRole("link", { name: "Back to substitutes" }).click()
    await expect(page).toHaveURL(/status=WAITLISTED/)
    await second.getByRole("link").click()
    await expect(page.getByText("#2 on the waitlist", { exact: true })).toBeVisible()
    await page.setViewportSize({ width: 360, height: 800 })
    await expect(page.getByText("#2 on the waitlist", { exact: true })).toBeVisible()
    const waitlistedTerm = page.getByRole("listitem").filter({
      has: page.getByText("#2 on the waitlist", { exact: true }),
    })
    const menu = waitlistedTerm.getByRole("button", { name: /^More actions: / })
    const bounds = await menu.boundingBox()
    expect(bounds).toMatchObject({ width: 44, height: 44 })
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(360)

    await menu.click()
    await expect(page.getByRole("menuitem")).toHaveText([
      "Change status",
      "Change term",
      "Withdraw",
    ])
    await page.getByRole("menuitem", { name: "Change status" }).click()
    await expect(page.getByRole("dialog").getByRole("combobox")).toBeVisible()
  })
})
