// The maps of the API (Swagger and BetterAuth's reference) are for the admin account only (PM in #1000).
import { request as httpRequest } from "node:http"
import { api, signIn } from "@/test/integration/test-api"

// The seed creates the admin from SUPERADMIN_* in apps/backend/.env (.env.example in CI).
const adminEmail = process.env.SUPERADMIN_EMAIL ?? "admin@example.com"
const adminPassword = process.env.SUPERADMIN_PASSWORD ?? "adminpassword"

const docs = ["/docs", "/docs/", "/docs-json", "/docs-yaml", "/auth/reference"]

// Paths that BetterAuth resolves to its reference. `fetch` would resolve the dot segments before
// sending, so these go out raw through node:http.
const disguisedDocs = [
  "/api/auth/./reference",
  "/api/auth/x/../reference",
  "/api/auth/x/%2e%2e/reference",
  "/api/auth/x\\..\\reference",
  "/api/auth/%2e/open-api/generate-schema",
  "/API/AUTH/REFERENCE",
  "http://localhost/api/docs-json",
]

function rawGet(path: string, headers: Record<string, string> = {}): Promise<number> {
  const { hostname, port } = new URL(api(""))
  return new Promise((resolve, reject) => {
    const req = httpRequest({ hostname, port, path, method: "GET", headers }, (response) => {
      response.resume()
      resolve(response.statusCode ?? 0)
    })
    req.on("error", reject)
    req.end()
  })
}

describe("API documentation access (integration)", () => {
  it.each(docs)("answers %s without a session with 401 and no content", async (path) => {
    const response = await fetch(api(path))

    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ statusCode: 401, code: "UNAUTHORIZED" })
  })

  it.each(disguisedDocs)("answers the raw path %s without a session with 401", async (path) => {
    expect(await rawGet(path)).toBe(401)
  })

  it.each<Record<string, string>>([
    { host: "localhost/api/auth/reference?" },
    { "x-forwarded-proto": "http://a/api/auth/reference?" },
    { host: "localhost/api/auth/open-api/generate-schema?" },
  ])(
    "answers a docs path moved into the headers %j without a session with 401",
    async (headers) => {
      expect(await rawGet("/api/auth/ok", headers)).toBe(401)
    },
  )

  it("answers the schema of BetterAuth's endpoints without a session with 401", async () => {
    expect((await fetch(api("/auth/open-api/generate-schema"))).status).toBe(401)
  })

  it.each(docs)("answers %s to a signed-in organizer with 403 and no content", async (path) => {
    const cookie = await signIn("organizator@example.com", "password1")
    const response = await fetch(api(path), { headers: { Cookie: cookie } })

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ statusCode: 403, code: "FORBIDDEN" })
  })

  it("serves the documentation to the admin", async () => {
    const cookie = await signIn(adminEmail, adminPassword)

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
