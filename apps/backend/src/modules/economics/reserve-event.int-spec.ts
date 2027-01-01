import {
  api,
  connectTestPrisma,
  resetAndSeed,
  signIn,
  waitForBlockedQuery,
} from "@/test/integration/test-api"

it.each([
  { method: "PUT", path: "economics/reserve", body: { amount: 100 } },
  { method: "POST", path: "expenses", body: { amount: 80, draftKey: crypto.randomUUID() } },
])(
  "returns 403 when the event is deleted while $method $path waits for its lock",
  async ({ method, path, body }) => {
    const prisma = await connectTestPrisma()
    try {
      await resetAndSeed(prisma)
      const email = "organizator@example.com"
      const cookie = await signIn(email, "password1")
      const organization = await prisma.organization.findFirstOrThrow({
        where: { members: { some: { user: { email } } } },
      })
      const event = await prisma.event.create({
        data: { organizationId: organization.id, name: "Camp", publicToken: "reserve-event" },
      })

      let save!: Promise<Response>
      await prisma.$transaction(
        async (tx) => {
          await tx.event.delete({ where: { id: event.id } })
          // The access check can still see the event until this deletion commits.
          const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`
          save = fetch(api(`/organizer/events/${event.id}/${path}`), {
            method,
            headers: { Cookie: cookie, "Content-Type": "application/json" },
            body: JSON.stringify(body),
          })
          await waitForBlockedQuery(prisma, pid, "FROM event WHERE id")
        },
        { timeout: 10_000 },
      )

      const response = await save
      expect(response.status).toBe(403)
      expect(await response.json()).toMatchObject({ code: "FORBIDDEN" })
    } finally {
      await prisma.$disconnect()
    }
  },
)
