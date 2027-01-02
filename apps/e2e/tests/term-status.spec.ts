import { expect, test, type Locator, type Page } from "@playwright/test"
import { ORGANIZER, SUMMER_CAMP_LINK } from "./support/accounts"
import { openEventList, signIn } from "./support/auth"

type Activate = (locator: Locator) => Promise<void>

async function applyForFirstTerm(page: Page, activate: Activate, lastName: string) {
  await page.goto(SUMMER_CAMP_LINK)
  await page.getByLabel("First name").fill("Karel")
  await page.getByLabel("Last name").fill(lastName)
  await page.getByLabel("Date of birth").fill("2012-05-12")
  await activate(page.getByRole("combobox", { name: "Gender" }))
  await activate(page.getByRole("option", { name: "Man", exact: true }))
  await activate(
    page
      .getByRole("group", { name: /Choose at least one term/ })
      .getByRole("checkbox")
      .first(),
  )
  await page.getByLabel("Contact e-mail").fill(`${lastName.toLowerCase()}@example.com`)
  await activate(page.getByLabel(/I agree to the processing/))
  await activate(page.getByRole("button", { name: "Continue to review" }))
  await activate(page.getByRole("button", { name: "Submit application" }))
  await expect(page).toHaveURL(/\/apply\/confirmation\//)
}

async function openApplication(page: Page, activate: Activate, lastName: string, isPhone: boolean) {
  await signIn(page, "organizer", ORGANIZER)
  await openEventList(page)
  await activate(page.getByRole("link", { name: /Letní kemp 2027(?! – demo)/ }))
  const sections = page.getByRole("navigation", { name: "Event sections" })
  if (isPhone) {
    await activate(sections.getByRole("button", { name: "Overview", exact: true }))
    await activate(
      page
        .getByRole("dialog", { name: "Event sections" })
        .getByRole("link", { name: "Applications", exact: true }),
    )
  } else {
    await activate(sections.getByRole("link", { name: "Applications", exact: true }))
  }
  const search = page.getByRole("searchbox", { name: "Search applications" })
  await search.fill(lastName)
  await search.press("Enter")
  // The phone card has no payment action; its arrow opens the same detail.
  const detail = page.getByRole("link", { name: /^Application detail · / })
  await expect(detail).toHaveCount(1)
  await activate(detail)
}

async function payAndReopenDetails(page: Page, activate: Activate, hasReducedMotion: boolean) {
  const record = page.getByRole("button", { name: "Record payment for the term" })
  const dialog = page.getByRole("dialog", { name: "Record payment" })
  await activate(record)
  await expect(dialog).toHaveCSS("animation-name", hasReducedMotion ? "none" : "dialog-appear")
  await activate(dialog.getByRole("button", { name: "Cancel", exact: true }))
  await activate(record)
  await expect(dialog.getByRole("radio", { name: /^Pay the remaining/ })).toBeChecked()
  await activate(dialog.getByRole("button", { name: "Record payment", exact: true }))
  await expect(dialog).not.toBeVisible()

  const paidBadge = page.getByText("Paid", { exact: true }).and(page.locator("[data-slot=badge]"))
  await expect(paidBadge).toBeVisible()
  await expect(page.getByRole("button", { name: "Copy variable symbol" })).toBeVisible()
  await activate(record)
  await expect(dialog).toBeVisible()
  await activate(dialog.getByRole("button", { name: "Cancel", exact: true }))
}

// Exercise the same organizer journey in the desktop project with mouse or a 360 px touch context.
for (const device of ["desktop", "360 px phone"]) {
  const isPhone = device === "360 px phone"
  test.describe(`Status in a term on ${device}`, () => {
    if (isPhone) {
      test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true })
    }

    for (const reducedMotion of ["no-preference", "reduce"] as const) {
      test(`reopens payment controls and withdraws a participant (${reducedMotion})`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion })
        const activate: Activate = (locator) => (isPhone ? locator.tap() : locator.click())
        const lastName = `Zruseny-${Date.now()}`
        await applyForFirstTerm(page, activate, lastName)
        await openApplication(page, activate, lastName, isPhone)
        const record = page.getByRole("button", { name: "Record payment", exact: true })
        const term = page.getByRole("listitem").filter({ has: record })
        const heading = term.getByRole("heading", { level: 3 })
        const menu = term.getByRole("button", { name: /^More actions: / })
        await expect(heading).toBeVisible()
        const headingBox = await heading.boundingBox()
        if (!headingBox) throw new Error("Missing term heading box")
        for (const action of [term.getByRole("button", { name: "Record payment" }), menu]) {
          await expect(action).toBeVisible()
          const buttonBox = await action.boundingBox()
          if (!buttonBox) throw new Error("Missing term action box")
          // Beside the term on desktop; on a phone the two actions take a row under it.
          if (isPhone) {
            expect(buttonBox.y).toBeGreaterThan(headingBox.y + headingBox.height)
            expect(buttonBox.height).toBe(44)
          } else {
            expect(buttonBox.x).toBeGreaterThanOrEqual(headingBox.x + headingBox.width)
          }
        }
        if (!isPhone) {
          await menu.hover()
          await expect(page.getByRole("tooltip", { name: /^More actions: / })).toBeVisible()
        }
        await payAndReopenDetails(page, activate, reducedMotion === "reduce")

        const termMenu = page
          .getByRole("region", { name: "Terms" })
          .getByRole("button", { name: /^More actions: / })
        await activate(termMenu)
        await activate(page.getByRole("menuitem", { name: "Withdraw", exact: true }))
        const dialog = page.getByRole("dialog")
        await expect(
          dialog.getByRole("heading", { name: "Impact of the withdrawal" }),
        ).toBeVisible()
        await activate(dialog.getByRole("button", { name: "Withdraw participant" }))
        const confirmation = page.getByText("The participant was withdrawn", { exact: true })
        await expect(confirmation).toBeInViewport({ ratio: 1 })
        const toast = page.getByRole("listitem").filter({ has: confirmation })
        await expect(toast).toHaveCSS("opacity", "1")
        if (reducedMotion === "reduce") {
          await expect(toast).toHaveCSS("transition-property", "none")
        } else {
          await expect(toast).toHaveCSS("transition-duration", "0.18s")
        }
        await activate(page.getByRole("link", { name: /History of changes/ }))
        await expect(
          page
            .getByText(/Confirmed → Cancelled/)
            .filter({ visible: true })
            .first(),
        ).toBeVisible()
        await activate(page.getByRole("link", { name: "Back to the application" }))
        await activate(termMenu)
        await expect(page.getByRole("menuitem", { name: "Restore term" })).toBeVisible()
        await expect(page.getByRole("menuitem", { name: "Withdraw" })).toHaveCount(0)
      })
    }
  })
}
