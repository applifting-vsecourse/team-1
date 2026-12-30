// Rate limits of HTTP requests counted per client IP
// behind our proxy. The shared test server runs without limits (all tests send
// from 127.0.0.1), so this file starts its own built server with them on.
// Requests come from loopback, a trusted proxy, so `X-Forwarded-For` stands in
// for the client address the way Traefik sets it on staging.
import { ChildProcess, spawn } from "node:child_process"
import { createServer } from "node:net"
import { resolve } from "node:path"
import { connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

const backendRoot = resolve(__dirname, "../../..")
const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:3050"

let server: ChildProcess
let baseUrl: string

beforeAll(async () => {
  const port = await freePort()
  baseUrl = `http://127.0.0.1:${port}`
  // RATE_LIMIT_ENABLED is left unset on purpose: the limits must be on by default (deployments
  // do not set it).
  const env = { ...process.env }
  delete env.RATE_LIMIT_ENABLED
  server = spawn("node", ["dist/main.js"], {
    cwd: backendRoot,
    env: {
      ...env,
      PORT: String(port),
      BACKEND_URL: baseUrl,
      NODE_ENV: "test",
      RESEND_API_KEY: "",
      SMTP_HOST: "",
      WAITLIST_EXPIRY_INTERVAL_MS: "0",
      PAYMENT_REMINDER_INTERVAL_MS: "0",
    },
    stdio: "ignore",
  })
  await waitForHealth()
}, 40_000)

afterAll(() => {
  server?.kill()
})

const post = (
  path: string,
  client: string,
  body: unknown = {},
  cookie?: string,
): Promise<Response> =>
  fetch(`${baseUrl}/api${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: frontendUrl,
      "X-Forwarded-For": client,
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  })

/** Sends `count` requests one after another and returns their statuses. */
async function statuses(count: number, send: () => Promise<Response>): Promise<number[]> {
  const result: number[] = []
  for (let i = 0; i < count; i++) result.push((await send()).status)
  return result
}

describe("rate limits (integration)", () => {
  // Without an e-mail only the limits per IP count.
  const apply = (client: string, email?: string): Promise<Response> =>
    post("/public/events/no-such-link/applications", client, { email })

  it("let 100 applications a minute from one address through, refuse the 101st with TOO_MANY_REQUESTS", async () => {
    // Different applicants behind one shared address, as in a school or a company (#739).
    let applicant = 0
    const first = await statuses(100, () =>
      apply("203.0.113.10", `person${applicant++}@example.com`),
    )
    const over = await apply("203.0.113.10", "late@example.com")

    expect(first).not.toContain(429)
    expect(over.status).toBe(429)
    expect(await over.json()).toEqual({
      statusCode: 429,
      code: "TOO_MANY_REQUESTS",
      message: "Too many requests",
    })
  })

  it("count the client behind the proxy, not the proxy: another address still applies", async () => {
    await statuses(101, () => apply("203.0.113.20"))

    expect((await apply("203.0.113.21")).status).not.toBe(429)
  })

  it("ignore an address the client writes into X-Forwarded-For itself", async () => {
    await statuses(101, () => apply("203.0.113.30"))

    // Traefik appends the real client; whatever the client sent stays on the left.
    expect((await apply("198.51.100.7, 203.0.113.30")).status).toBe(429)
  })

  it("let 10 applications an hour with one e-mail through from any address, refuse the 11th", async () => {
    let client = 0
    const first = await statuses(10, () => apply(`198.51.100.${++client}`, "flooded@example.com"))
    const over = await apply("198.51.100.200", " Flooded@Example.com ")

    expect(first).not.toContain(429)
    expect(over.status).toBe(429)
    expect(await over.json()).toMatchObject({ code: "TOO_MANY_REQUESTS" })
    expect((await apply("198.51.100.200", "other@example.com")).status).not.toBe(429)
  })

  it("allow 5 organizer invitations a minute from one address, then answer 429", async () => {
    const organizerEmail = "organizator@example.com"
    const prisma = await connectTestPrisma()
    let organizationId: string
    try {
      await resetAndSeed(prisma)
      const owner = await prisma.user.findUniqueOrThrow({
        where: { email: organizerEmail },
        include: { memberships: true },
      })
      organizationId = owner.memberships[0]!.organizationId
    } finally {
      await prisma.$disconnect()
    }
    const cookie = await signIn(organizerEmail, "password1")
    const path = `/organizer/organizations/${organizationId}/invitations`
    let invitee = 0
    const invite = (): Promise<Response> =>
      post(path, "203.0.113.70", { email: `invitee-${++invitee}@example.com` }, cookie)

    const first = await invite()
    expect(first.status).toBe(201)
    expect(first.headers.get("x-ratelimit-limit-hour")).toBe("20")
    expect(await statuses(4, invite)).toEqual([201, 201, 201, 201])

    const over = await invite()
    expect(over.status).toBe(429)
    expect(await over.json()).toMatchObject({ code: "TOO_MANY_REQUESTS" })
  })

  it("allow 5 password sign-ins a minute, then answer 429", async () => {
    const signIn = (): Promise<Response> =>
      post("/auth/sign-in/email", "203.0.113.40", {
        email: "nobody@example.com",
        password: "wrong-password",
      })

    const first = await statuses(5, signIn)
    const over = await signIn()

    expect(first).toEqual([401, 401, 401, 401, 401])
    expect(over.status).toBe(429)
  })

  it("allow 3 magic-link requests a minute, then answer 429", async () => {
    const request = (): Promise<Response> =>
      post("/auth/sign-in/magic-link", "203.0.113.50", { email: "nobody@example.com" })

    const first = await statuses(3, request)
    const over = await request()

    expect(first).toEqual([200, 200, 200])
    expect(over.status).toBe(429)
  })

  it("allow 3 verification bypass tries a minute, then answer 429", async () => {
    const request = (): Promise<Response> =>
      post("/email-verification-bypass", "203.0.113.60", { token: "anything" })

    const first = await statuses(3, request)
    const over = await request()

    // The bypass is off on this server, so the allowed tries are answered 404.
    expect(first).toEqual([404, 404, 404])
    expect(over.status).toBe(429)
    // The hourly limit stayed at 100 when the one of the application grew (#739).
    expect(
      (await post("/email-verification-bypass", "203.0.113.61", {})).headers.get(
        "x-ratelimit-limit-hour",
      ),
    ).toBe("100")
  })

  it("do not count the account e-mail of the verification bypass as an applicant", async () => {
    let client = 0
    const tries = await statuses(11, () =>
      post("/email-verification-bypass", `192.0.2.${++client}`, {
        email: "organizer@example.com",
        password: "password1",
      }),
    )

    expect(tries).not.toContain(429)
  })
})

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const probe = createServer()
    probe.once("error", reject)
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address()
      probe.close(() =>
        typeof address === "object" && address
          ? resolvePort(address.port)
          : reject(new Error("No free port")),
      )
    })
  })
}

async function waitForHealth(): Promise<void> {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`${baseUrl}/api/health`)).ok) return
    } catch {
      // not listening yet
    }
    await new Promise((wait) => setTimeout(wait, 250))
  }
  throw new Error("Rate-limit test server did not start")
}
