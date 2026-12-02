// #295: the maps of the API (Swagger and BetterAuth's reference) are for signed-in users only.
import { api, signIn } from "@/test/integration/test-api"

const docs = ["/docs", "/docs/", "/docs-json", "/docs-yaml", "/auth/reference"]

describe("API documentation access (integration)", () => {
  it.each(docs)("answers %s without a session with 401 and no content", async (path) => {
    const response = await fetch(api(path))

    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ statusCode: 401, code: "UNAUTHORIZED" })
  })

  it("answers the schema of BetterAuth's endpoints without a session with 401", async () => {
    expect((await fetch(api("/auth/open-api/generate-schema"))).status).toBe(401)
  })

  it("serves the documentation to a signed-in user", async () => {
    const cookie = await signIn("organizator@example.com", "password1")

    const swagger = await fetch(api("/docs-json"), { headers: { Cookie: cookie } })
    expect(swagger.status).toBe(200)
    expect(await swagger.json()).toHaveProperty("paths")
    const ui = await fetch(api("/docs"), { headers: { Cookie: cookie }, redirect: "follow" })
    expect(ui.status).toBe(200)
    const reference = await fetch(api("/auth/reference"), { headers: { Cookie: cookie } })
    expect(reference.status).toBe(200)
  })

  it("keeps the rest of the auth API public", async () => {
    expect((await fetch(api("/auth/get-session"))).status).toBe(200)
  })
})
