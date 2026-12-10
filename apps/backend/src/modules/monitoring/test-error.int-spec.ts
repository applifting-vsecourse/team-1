// #1141: the admin can throw a test error that shows up in Sentry; nobody else can.
import { api, signIn } from "@/test/integration/test-api"

describe("Sentry test error (integration)", () => {
  const testError = (cookie?: string): Promise<Response> =>
    fetch(api("/monitoring/test-error"), {
      method: "POST",
      headers: cookie ? { Cookie: cookie } : {},
    })

  it("answers 500 INTERNAL to the admin", async () => {
    const cookie = await signIn(
      process.env.SUPERADMIN_EMAIL ?? "admin@example.com",
      process.env.SUPERADMIN_PASSWORD ?? "adminpassword",
    )
    const response = await testError(cookie)

    expect(response.status).toBe(500)
    expect(await response.json()).toMatchObject({ statusCode: 500, code: "INTERNAL" })
  })

  it("is closed to an organizer and to anyone without a session", async () => {
    expect((await testError(await signIn("organizator@example.com", "password1"))).status).toBe(403)
    expect((await testError()).status).toBe(401)
  })
})
