import { randomUUID } from "node:crypto"
import pg from "pg"
import { e2eDatabaseUrl } from "../../scripts/database-url.mjs"

/** Id of a seeded event, found by the token of its application link. */
export async function eventIdByPublicToken(publicToken: string): Promise<string> {
  const client = new pg.Client({ connectionString: e2eDatabaseUrl() })
  await client.connect()
  try {
    const { rows } = await client.query<{ id: string }>(
      `SELECT id FROM "event" WHERE "publicToken" = $1`,
      [publicToken],
    )
    return rows[0].id
  } finally {
    await client.end()
  }
}

/** Adds a term to a seeded event for one scenario, with enough setup to take applications. */
export async function withStartedTerm(
  publicToken: string,
  name: string,
  use: () => Promise<void>,
): Promise<void> {
  const client = new pg.Client({ connectionString: e2eDatabaseUrl() })
  const id = randomUUID()
  await client.connect()
  try {
    await client.query(
      `INSERT INTO "term" (id, "organizationId", "eventId", number, name, "startsOn", "endsOn", "priceCzk")
       SELECT $1, e."organizationId", e.id, MAX(t.number) + 1, $3,
              (now() AT TIME ZONE 'Europe/Prague')::date, (now() AT TIME ZONE 'Europe/Prague')::date, 1000
       FROM "event" e JOIN "term" t ON t."eventId" = e.id
       WHERE e."publicToken" = $2 GROUP BY e.id`,
      [id, publicToken, name],
    )
    await client.query(
      `INSERT INTO "room" (id, "organizationId", "termId", name, capacity, gender)
       SELECT $1, "organizationId", id, 'Test room', 4, 'MALE' FROM "term" WHERE id = $1`,
      [id],
    )
    await use()
  } finally {
    try {
      await client.query('DELETE FROM "term" WHERE id = $1', [id])
    } finally {
      await client.end()
    }
  }
}
