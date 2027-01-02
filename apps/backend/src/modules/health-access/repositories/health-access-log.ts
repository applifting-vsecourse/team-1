import { Prisma } from "@/generated/prisma/client"
import { HealthAccessEntry } from "@/modules/health-access/domain/health-access"

/** Anything that can create rows: the Prisma service or a transaction. */
type Db = Pick<Prisma.TransactionClient, "healthAccessLog">

/**
 * The one place that writes the access log. Callers hand it the transaction of the data they write, so a write of
 * the data and its record stand or fall together; a view is recorded before the data leave the server.
 */
export async function recordHealthAccess(db: Db, entries: HealthAccessEntry[]): Promise<void> {
  if (entries.length === 0) return
  await db.healthAccessLog.createMany({
    data: entries.map((entry) => ({
      organizationId: entry.organizationId,
      applicationId: "applicationId" in entry ? entry.applicationId : null,
      teamMemberId: "teamMemberId" in entry ? entry.teamMemberId : null,
      teamMemberName: "teamMemberId" in entry ? entry.teamMemberName : null,
      actorId: entry.actor.id,
      actorName: entry.actor.name,
      kind: entry.kind,
      subject: entry.subject,
      termId: entry.termId,
    })),
  })
}
