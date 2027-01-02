import { expect, test } from "@playwright/test"
import { SUMMER_CAMP_LINK } from "./support/accounts"
import { withStartedTerm } from "./support/events"
import { expectFitsViewport } from "./support/layout"
import { latestMagicLinkToken, requestSignInLink } from "./support/magic-link"

// US-23 application from a link, US-40 price, US-25 / US-27 submit and status. Runs on a phone too (@mobile).
test.describe("Application from a link", { tag: "@mobile" }, () => {
  test("an incomplete application focuses the first invalid field and describes its error", async ({
    page,
  }) => {
    await page.goto(SUMMER_CAMP_LINK)
    await page.getByRole("button", { name: "Continue to review" }).click()
    const firstName = page.getByLabel("First name")
    await expect(firstName).toBeFocused()
    await expect(firstName).toHaveAttribute("aria-invalid", "true")
    await expect(firstName).toHaveAccessibleDescription(/first name/i)
  })

  test("applicant opens the bilingual privacy policy and keeps a draft", async ({
    page,
  }, testInfo) => {
    if (testInfo.project.name === "mobile") await page.setViewportSize({ width: 360, height: 800 })
    await page.goto(SUMMER_CAMP_LINK)
    await page.getByLabel("First name").fill("Karel")
    const consent = page.getByRole("checkbox", { name: /I agree to the processing/ })
    const link = page.getByRole("link", { name: "processing of personal data" })
    await expectFitsViewport(page, link)
    const [policy] = await Promise.all([page.waitForEvent("popup"), link.click()])
    if (testInfo.project.name === "mobile")
      await policy.setViewportSize({ width: 360, height: 800 })
    await expect(policy).toHaveURL(/\/privacy-policy$/)
    await expectFitsViewport(policy, policy.getByText("The details stated here are not valid."))
    await expectFitsViewport(
      policy,
      policy.getByRole("heading", { name: "Togena personal data processing policy" }),
    )
    await expect(policy.getByText("Version 1.3, effective 1 Jan 2027.")).toBeVisible()
    await policy.getByRole("button", { name: "Change language" }).click()
    await policy.getByRole("menuitemradio", { name: "Čeština" }).click()
    await expectFitsViewport(policy, policy.getByText("Uvedené údaje nejsou platné."))
    await expectFitsViewport(
      policy,
      policy.getByRole("heading", { name: "Zásady zpracování osobních údajů platformy Togena" }),
    )
    await expect(policy.getByText("Verze 1.3, platné od 1. 1. 2027.")).toBeVisible()
    await policy.close()
    await expect(page.getByLabel("First name")).toHaveValue("Karel")
    await expect(consent).not.toBeChecked()
  })

  test("applicant sees the event and the price of the chosen terms", async ({ page }, testInfo) => {
    const mobile = testInfo.project.name === "mobile"
    if (mobile) await page.setViewportSize({ width: 360, height: 800 })
    await page.goto(SUMMER_CAMP_LINK)
    const name = "Application for Letní kemp 2027"
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible()
    const venue = page.getByText("Tábořiště Pod Lesem, Sázava").filter({ visible: true })
    await expectFitsViewport(page, venue)
    const summary = page.getByRole("region", { name })
    if (mobile) await expect(summary).toHaveCount(0)
    else await expect(summary).toBeVisible()

    const terms = page
      .getByRole("group", { name: /Choose at least one term/ })
      .getByRole("checkbox")
    // A panel next to the form on a desktop, a bar at the bottom on a phone: the same region.
    const total = page.getByRole("region", { name: "Price of selected terms" })

    await terms.nth(0).check()
    await expect(total).toContainText("4,500")

    await terms.nth(1).check()
    await expect(total).toContainText("9,400")
  })

  test("gender help opens even at the bottom of its touch target", async ({ page }, testInfo) => {
    const mobile = testInfo.project.name === "mobile"
    if (mobile) await page.setViewportSize({ width: 360, height: 800 })
    await page.goto(SUMMER_CAMP_LINK)
    const help = page.getByRole("button", { name: "Why do we ask about gender?" })
    const gender = page.getByRole("combobox", { name: "Gender" })
    await expect(help).toBeVisible()
    if (mobile) {
      const { width, height, y } = (await help.boundingBox())!
      expect(width).toBeGreaterThanOrEqual(44)
      expect(height).toBeGreaterThanOrEqual(44)
      expect(y + height).toBeLessThanOrEqual((await gender.boundingBox())!.y)
      await help.tap({ position: { x: width / 2, y: height - 2 } })
    } else {
      await help.click()
    }
    await expect(page.getByText(/We need your gender to assign rooms/)).toBeVisible()
    await expect(gender).toHaveAttribute("aria-expanded", "false")
  })

  test("applicant can select future terms and does not see a term that already started", async ({
    page,
  }) => {
    const token = SUMMER_CAMP_LINK.split("/").at(-1)!
    await withStartedTerm(token, "Started today", async () => {
      await page.goto(SUMMER_CAMP_LINK)
      const terms = page.getByRole("group", { name: /Choose at least one term/ })
      await expect(terms.getByRole("checkbox")).toHaveCount(2)
      await expect(terms.getByRole("checkbox", { name: /Started today/ })).toHaveCount(0)
    })
  })

  test("applicant submits, lands on the confirmation and sees the application after signing in", async ({
    page,
  }, testInfo) => {
    if (testInfo.project.name === "mobile") {
      await page.setViewportSize({ width: 360, height: 800 })
    }
    // Unique per run: the same name and birth date on the same term is a duplicate (US-23),
    // and the desktop and mobile projects share one database.
    const unique = `${Date.now()}`
    const email = `prihlaska-${unique}@example.com`
    await page.goto(SUMMER_CAMP_LINK)

    await page.getByLabel("First name").fill("Karel")
    await page.getByLabel("Last name").fill(`Novotný ${unique}`)
    await page.getByLabel("Pronouns").fill("he/him")
    await page.getByLabel("Date of birth").fill("12/05/2012")
    await page.getByRole("combobox", { name: "Gender" }).click()
    await page.getByRole("option", { name: "Man", exact: true }).click()
    await page
      .getByRole("group", { name: /Choose at least one term/ })
      .getByRole("checkbox")
      .first()
      .check()
    await page.getByLabel("Contact e-mail").fill(email)
    await page.getByLabel(/I agree to the processing/).check()
    await page.getByRole("button", { name: "Continue to review" }).click()
    await expect(page.getByRole("heading", { name: "Review your application" })).toBeVisible()
    const policyLink = page.getByRole("link", { name: /Privacy policy.*opens in a new tab/ })
    await expectFitsViewport(page, policyLink)
    const [policy] = await Promise.all([page.waitForEvent("popup"), policyLink.press("Enter")])
    await expect(policy).toHaveURL(/\/privacy-policy$/)
    await policy.close()
    await expect(page.getByRole("heading", { name: "Review your application" })).toBeVisible()
    await expect(page.getByText(email, { exact: true })).toBeVisible()

    // A temporary failure reading the result must not turn a successful submission into an error.
    let confirmationRequests = 0
    await page.route("**/api/public/applications/*", async (route) => {
      confirmationRequests += 1
      if (confirmationRequests === 1) {
        await route.fulfill({ status: 503, json: { code: "INTERNAL" } })
        return
      }
      await route.continue()
    })
    await page.evaluate(() => {
      document.documentElement.dataset.confirmationErrorShown = "false"
      new MutationObserver(() => {
        if (document.querySelector("h1")?.textContent?.trim() === "Something went wrong") {
          document.documentElement.dataset.confirmationErrorShown = "true"
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true })
    })
    await page.getByRole("button", { name: "Submit application" }).click()

    await expect(page).toHaveURL(/\/apply\/confirmation\//)
    await expect(
      page.getByRole("heading", { level: 1, name: "We've received your application" }),
    ).toBeFocused()
    expect(confirmationRequests).toBeGreaterThanOrEqual(2)
    await expect(page.locator("html")).toHaveAttribute("data-confirmation-error-shown", "false")
    // US-25: the term status and where to pay.
    await expect(
      page.getByRole("heading", { level: 2, name: "Your place is confirmed" }),
    ).toBeVisible()
    await expect(page.getByText("Amount due", { exact: true })).toBeVisible()
    await expect(page.getByText("2900123456/2010")).toBeVisible()
    const deadline = page.getByText(/^\d{1,2} [A-Za-z]+ \d{4}$/)
    await expectFitsViewport(page, page.getByText("Due date", { exact: true }), deadline)
    const dueDate = await deadline.innerText()

    // The applicant has no password yet: the e-mailed link leads to setting one, then to the application.
    await requestSignInLink(page, email)
    await expect(page.getByRole("heading", { level: 1, name: "Check your e-mail" })).toBeFocused()
    await page.goto(`/participant/magic-link?token=${await latestMagicLinkToken(email)}`)
    await page.getByRole("button", { name: "Sign in" }).click()
    await page.getByLabel("New password", { exact: true }).fill("own-password-1")
    await page.getByRole("button", { name: "Set password", exact: true }).click()

    await expect(page.getByRole("heading", { level: 1, name: "My applications" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Letní kemp 2027", level: 2 })).toBeVisible()
    await expect(page.getByText(/Confirmed|Waitlisted/).first()).toBeVisible()
    await expect(page.getByRole("note")).toContainText(`due ${dueDate}`)

    // US-121: the detail ends with who to call or write to; one tap dials or opens the mail.
    await page.getByRole("region", { name: "Letní kemp 2027" }).getByRole("link").first().click()
    const applicationTitle = page.getByRole("heading", {
      level: 1,
      name: `Karel Novotný ${unique}`,
    })
    const terms = page.getByRole("region", { name: "Terms", exact: true })
    const termStatus = terms.getByText("Confirmed", { exact: true }).first()
    const termDates = terms.getByText(/4.*10 Jul/).first()
    // The title is the participant's name (Figma F4), so a long one may wrap: only the fit is checked.
    await expectFitsViewport(page, applicationTitle, terms, termStatus, termDates)
    await expect(page.getByText("Organization contact", { exact: true })).toBeVisible()
    await expect(page.getByRole("link", { name: "info@letni-kemp.example" })).toHaveAttribute(
      "href",
      "mailto:info@letni-kemp.example",
    )
    await expect(page.getByRole("link", { name: "+420 777 000 003" })).toHaveAttribute(
      "href",
      "tel:+420777000003",
    )

    await page.getByRole("link", { name: "Edit application", exact: true }).click()
    await expect(page.getByLabel("Pronouns")).toHaveValue("he/him")
  })
})
