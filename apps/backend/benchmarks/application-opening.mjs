import assert from "node:assert/strict"
import { execFileSync, fork } from "node:child_process"
import { randomBytes, randomUUID } from "node:crypto"
import { once } from "node:events"
import { setTimeout as sleep } from "node:timers/promises"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "../dist/generated/prisma/client.js"

const bursts = 50
const burstSize = 10
const intervalMs = 1000
const submissionCount = bursts * burstSize
const localPostgres = new URL(
  process.env.BENCHMARK_POSTGRES_URL ?? "postgresql://togena:togena@127.0.0.1:5433/postgres",
)
assert(
  ["postgres:", "postgresql:"].includes(localPostgres.protocol) &&
    localPostgres.hostname === "127.0.0.1" &&
    localPostgres.pathname === "/postgres" &&
    !localPostgres.search &&
    !localPostgres.hash,
  "BENCHMARK_POSTGRES_URL must point to postgresql://…@127.0.0.1:PORT/postgres without options",
)

const databaseName = `togena_benchmark_${randomUUID().replaceAll("-", "")}`
const databaseUrl = new URL(localPostgres)
databaseUrl.pathname = `/${databaseName}`
const admin = connect(localPostgres)
const prisma = connect(databaseUrl)

try {
  await admin.$executeRawUnsafe(`CREATE DATABASE "${databaseName}"`)
  try {
    execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
      cwd: new URL("../", import.meta.url),
      env: { ...process.env, DATABASE_URL: databaseUrl.href },
      stdio: "inherit",
    })
    const fixture = await makeFixture()
    await runAgainstLocalApi(fixture)
  } finally {
    await prisma.$disconnect()
    await admin.$executeRawUnsafe(`DROP DATABASE "${databaseName}" WITH (FORCE)`)
  }
} finally {
  await admin.$disconnect()
}

function connect(url) {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) })
}

async function makeFixture() {
  const capacity = { FEMALE: 37, MALE: 43 }
  const organization = await prisma.organization.create({
    data: { name: "Synthetic benchmark organization", bankAccount: "2900123456/2010" },
  })
  const event = await prisma.event.create({
    data: {
      organizationId: organization.id,
      publicToken: randomUUID(),
      registrationLaunchedAt: new Date(),
      name: "Synthetic opening",
      evaluationMode: "AUTOMATIC",
      terms: {
        create: {
          organizationId: organization.id,
          number: 1,
          priceCzk: 1000,
          startsOn: new Date(Date.now() + 30 * 86_400_000),
          endsOn: new Date(Date.now() + 37 * 86_400_000),
          rooms: {
            create: Object.entries(capacity).map(([gender, beds]) => ({
              organizationId: organization.id,
              name: gender,
              gender,
              capacity: beds,
            })),
          },
        },
      },
    },
    include: { terms: true },
  })
  return { event, termId: event.terms[0].id, capacity }
}

async function runAgainstLocalApi(fixture) {
  // A fresh loopback-only process simulates many legitimate senders from one local client.
  const server = fork(new URL("local-api.mjs", import.meta.url), {
    cwd: new URL("../", import.meta.url),
    env: {
      PATH: process.env.PATH,
      NODE_ENV: "test",
      LOG_LEVEL: "error",
      DATABASE_URL: databaseUrl.href,
      BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
      RATE_LIMIT_ENABLED: "false",
    },
    execArgv: [],
    stdio: ["ignore", "inherit", "inherit", "ipc"],
  })
  const exited = once(server, "exit")
  try {
    const [port] = await Promise.race([
      once(server, "message", { signal: AbortSignal.timeout(30_000) }),
      exited.then(([code]) => {
        throw new Error(`The benchmark API stopped (exit ${code})`)
      }),
    ])
    const url = `http://127.0.0.1:${port}/api/public/events/${fixture.event.publicToken}/applications`
    await measure(url, fixture)
  } finally {
    server.kill()
    await exited
  }
}

async function measure(url, { event, termId, capacity }) {
  const start = performance.now()
  const pending = []
  for (let burst = 0; burst < bursts; burst++) {
    await sleep(Math.max(0, start + burst * intervalMs - performance.now()))
    for (let slot = 0; slot < burstSize; slot++) {
      pending.push(submit(url, termId, burst * burstSize + slot, start))
    }
  }
  const results = await Promise.all(pending)
  const stored = await prisma.application.findMany({
    where: { eventId: event.id },
    orderBy: [{ submittedAt: "asc" }, { number: "asc" }],
    select: { number: true, email: true, gender: true, terms: true },
  })
  const latencies = results.map(({ durationMs }) => durationMs).sort((a, b) => a - b)
  const sentWithinMs = Math.max(...results.map(({ sentAtMs }) => sentAtMs))
  const maxMs = latencies.at(-1)
  const ingressOrder = results.toSorted((a, b) => a.arrival - b.arrival)
  const storedByEmail = new Map(stored.map((application) => [application.email, application]))
  const ingressPositions = new Map(ingressOrder.map(({ email }, index) => [email, index + 1]))
  const moved = stored.filter(({ email }, index) => ingressPositions.get(email) !== index + 1)
  const seenAtIngress = { FEMALE: 0, MALE: 0 }
  const ingressDecisionMismatches = ingressOrder.filter(({ email, gender }) => {
    const expected = seenAtIngress[gender]++ < capacity[gender] ? "CONFIRMED" : "WAITLISTED"
    return storedByEmail.get(email)?.terms[0]?.status !== expected
  }).length
  console.log(
    JSON.stringify(
      {
        sent: results.length,
        http201: results.filter(({ status }) => status === 201).length,
        stored: stored.length,
        confirmed: stored.filter(({ terms }) => terms[0]?.status === "CONFIRMED").length,
        waitlisted: stored.filter(({ terms }) => terms[0]?.status === "WAITLISTED").length,
        sentWithinMs: Math.round(sentWithinMs),
        outOfIngressOrder: moved.length,
        ingressDecisionMismatches,
        p50Ms: Math.round(latencies[Math.ceil(latencies.length * 0.5) - 1]),
        p95Ms: Math.round(latencies[Math.ceil(latencies.length * 0.95) - 1]),
        maxMs: Math.round(maxMs),
      },
      null,
      2,
    ),
  )

  assert.equal(results.length, submissionCount)
  assert(sentWithinMs <= 60_000, "All 500 submissions must start within one minute")
  const failed = results.filter(({ status }) => status !== 201)
  assert.equal(failed.length, 0, `Failed responses: ${JSON.stringify(failed.slice(0, 5))}`)
  assert.equal(stored.length, submissionCount)
  const byEmail = new Map(results.map((result) => [result.email, result]))
  const seenByGender = { FEMALE: 0, MALE: 0 }
  let previousNumber = 0
  for (const application of stored) {
    const result = byEmail.get(application.email)
    assert(result, `Unexpected or repeated stored email: ${application.email}`)
    byEmail.delete(application.email)
    assert(application.number > previousNumber, "Server time and server-assigned sequence disagree")
    previousNumber = application.number
    assert.equal(application.gender, result.gender)
    const expected =
      seenByGender[application.gender]++ < capacity[application.gender] ? "CONFIRMED" : "WAITLISTED"
    assert.equal(application.terms.length, 1)
    assert.equal(application.terms[0].termId, termId)
    assert.equal(application.terms[0].status, expected, `Application ${application.number}`)
    assert.equal(result.body.applications.length, 1)
    assert.equal(result.body.applications[0].number, application.number)
    assert.deepEqual(
      result.body.applications[0].terms.map(({ termId, status }) => ({ termId, status })),
      [{ termId, status: expected }],
    )
  }
  assert.deepEqual(
    ingressOrder.map(({ arrival }) => arrival),
    Array.from({ length: submissionCount }, (_, index) => index + 1),
    "The API must observe exactly 500 unique arrivals",
  )
  assert(maxMs <= 3000, `Slowest application took ${maxMs.toFixed(1)} ms (maximum 3000 ms)`)
  console.log("Verified all persisted applications and both queues in server order.")
}

async function submit(url, termId, index, start) {
  const email = `applicant-${index}@example.test`
  const gender = index % 2 === 0 ? "FEMALE" : "MALE"
  const payload = JSON.stringify({
    email,
    consent: true,
    participants: [
      {
        firstName: "Synthetic",
        lastName: `Participant${index}`,
        birthDate: "2014-05-18",
        gender,
        termIds: [termId],
      },
    ],
  })
  const launchedAt = performance.now()
  const sentAtMs = launchedAt - start
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    })
    const body = await response.json()
    const arrival = Number(response.headers.get("x-benchmark-arrival"))
    return {
      email,
      gender,
      status: response.status,
      arrival,
      body,
      sentAtMs,
      durationMs: performance.now() - launchedAt,
    }
  } catch (error) {
    return {
      email,
      gender,
      error: String(error),
      sentAtMs,
      durationMs: performance.now() - launchedAt,
    }
  }
}
