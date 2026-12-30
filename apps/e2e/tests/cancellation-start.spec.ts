import { expect, test } from "@playwright/test"
import { ORGANIZER } from "./support/accounts"
import { openEventList, signIn } from "./support/auth"

test("organizer sets the cancellation start date in a usable 360 px settings screen", async ({
  page,
}) => {
  await signIn(page, "organizer", ORGANIZER)
  await openEventList(page)
  await page.getByRole("link", { name: /Letní kemp 2027(?! – demo)/ }).click()
  await page
    .getByRole("navigation", { name: "Event sections" })
    .getByRole("link", { name: "Settings" })
    .click()
  await page.getByRole("tab", { name: "Applications" }).click()
  await page.setViewportSize({ width: 360, height: 800 })

  await expect(
    page.getByRole("heading", { name: "Approval of participant requests" }),
  ).toBeVisible()
  await expect(
    page.getByText(
      "Approval is off. New term changes and cancellations are carried out immediately.",
    ),
  ).toBeVisible()
  // Another spec may have switched approval on already; a click would turn it off.
  const approval = page.getByRole("switch", { name: "Turn on approval" })
  if ((await approval.getAttribute("aria-checked")) !== "true") await approval.click()
  await page.setViewportSize({ width: 360, height: 600 })
  await page.getByRole("button", { name: "Choose a date in the calendar" }).click()
  const calendar = page.getByRole("grid")
  await expect(calendar).toBeVisible()
  const popover = page.getByRole("dialog").filter({ has: calendar })
  await expect(popover).toBeInViewport({ ratio: 1 })
  await page.keyboard.press("Escape")
  await expect(calendar).toBeHidden()

  await page.getByRole("textbox", { name: "Approve requests from" }).fill("01/07/2035")
  await page.getByRole("button", { name: "Save settings" }).scrollIntoViewIfNeeded()
  await expect(page.getByRole("button", { name: "Save settings" })).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await page.getByRole("button", { name: "Save settings" }).click()
  await expect(page.getByText("Approval is set.")).toBeVisible()
})
