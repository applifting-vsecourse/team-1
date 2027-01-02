import { expect, test } from "@playwright/test"
import { ORGANIZER, PARTICIPANT } from "./support/accounts"
import { openEventList, signIn, signOut } from "./support/auth"

// Approval is switched on from today (the English field format is DD/MM/YYYY); past days are rejected.
const today = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Prague",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
}).format(new Date())

test("participant submits a cancellation request and organizer declines it at 360 px", async ({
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
  // Another spec may have switched approval on already; a click would turn it off.
  const approval = page.getByRole("switch", { name: "Turn on approval" })
  if ((await approval.getAttribute("aria-checked")) !== "true") await approval.click()
  const cancellationDate = page.getByRole("textbox", { name: "Approve requests from" })
  await cancellationDate.clear()
  await cancellationDate.fill(today)
  await page.getByRole("button", { name: "Save settings" }).click()
  await expect(page.getByText("Approval is set.", { exact: true })).toBeVisible()
  await signOut(page, ORGANIZER)
  await expect(page).toHaveURL(/\/$/)

  await signIn(page, "participant", PARTICIPANT)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole("region", { name: "Letní kemp 2027" }).getByRole("link").first().click()
  await page.getByRole("button", { name: "Cancel term" }).click()
  const dialog = page.getByRole("dialog", { name: "Request cancellation" })
  const send = dialog.getByRole("button", { name: "Send request" })
  const scope = dialog.getByRole("combobox", { name: "What do you want to cancel?" })
  await expect(scope).toHaveAttribute("data-placeholder", "")
  await expect(send).toBeDisabled()
  await scope.click()
  await expect(page.getByRole("option", { name: "Only 1. týden" })).toBeVisible()
  await page.getByRole("option", { name: "Whole application" }).click()
  await expect(dialog.getByRole("heading", { name: "Impact after approval" })).toBeVisible()
  await send.click()
  await expect(page.getByText("Cancellation request sent", { exact: true })).toBeVisible()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("heading", { name: "Term cancellation", exact: true })).toBeVisible()
  const chip = page.getByText("Awaiting approval", { exact: true })
  await expect(chip).toBeVisible()
  await expect(chip).toHaveAttribute("data-variant", "warning")
  const pendingRequest = page.locator('[data-slot="card"]').filter({ has: chip })
  await expect(pendingRequest.getByText("Current participation")).toBeVisible()
  await expect(pendingRequest.getByText(/1\. týden · Confirmed/)).toBeVisible()
  await expect(
    pendingRequest.getByText("Your original participation remains valid for now."),
  ).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await signOut(page, PARTICIPANT)
  await expect(page).toHaveURL(/\/$/)

  await signIn(page, "organizer", ORGANIZER)
  await openEventList(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole("link", { name: /Letní kemp 2027(?! – demo)/ }).click()
  await page
    .getByRole("navigation", { name: "Event sections" })
    .getByRole("link", { name: "Applications" })
    .click()
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole("radio", { name: "Change requests" }).click()
  await page.getByRole("button", { name: "Review request" }).click()
  const review = page.getByRole("dialog", { name: /^Review request:/ })
  await expect(review.getByRole("heading", { name: /^Review request:/ })).toBeVisible()
  await review.getByRole("link", { name: "Application detail" }).click()
  await expect(page.getByRole("link", { name: "Back to requests for approval" })).toBeVisible()
  await page.getByRole("link", { name: "Back to requests for approval" }).click()
  await expect(page.getByRole("radio", { name: "Change requests" })).toBeChecked()
  await page.getByRole("button", { name: "Review request" }).click()
  await review.getByRole("button", { name: "Decline request" }).scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await review.getByRole("button", { name: "Decline request" }).click()
  const confirmation = page.getByRole("dialog", { name: "Decline request" })
  await confirmation
    .getByRole("textbox", { name: "Reason for declining" })
    .fill("Please contact us")
  await confirmation.getByRole("button", { name: "Decline request" }).click()
  await expect(page.getByText("Request declined")).toBeVisible()
})
