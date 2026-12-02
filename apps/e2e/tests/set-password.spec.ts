import { expect, test } from "@playwright/test"
import { signIn, signOut } from "./support/auth"
import { latestMagicLinkToken, requestSignInLink } from "./support/magic-link"
import { createParticipantWithoutPassword } from "./support/participants"

// US-01 + US-04: a new participant enters by the link, chooses a password and signs in with it later.
test(
  "new participant sets a password and signs in with it",
  { tag: "@mobile" },
  async ({ page }) => {
    const { email } = await createParticipantWithoutPassword()
    const password = `own-${Date.now()}`

    await requestSignInLink(page, email)
    await expect(page.getByRole("heading", { level: 1, name: "Check your e-mail" })).toBeFocused()
    await page.goto(`/participant/magic-link?token=${await latestMagicLinkToken(email)}`)
    await page.getByRole("button", { name: "Sign in" }).click()

    await expect(page.getByRole("heading", { level: 1, name: "Set your password" })).toBeVisible()
    await page.getByLabel("New password", { exact: true }).fill(password)
    await page.getByRole("button", { name: "Set password", exact: true }).click()
    await expect(page.getByRole("heading", { level: 1, name: "My applications" })).toBeVisible()

    await signOut(page, { email, password })
    // Sign-out ends on the landing page; leaving earlier would abort the request and keep the session.
    await expect(page).toHaveURL(/\/$/)
    await signIn(page, "participant", { email, password })
    await expect(page.getByRole("heading", { level: 1, name: "My applications" })).toBeVisible()
  },
)
