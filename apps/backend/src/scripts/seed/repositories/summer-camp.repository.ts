import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Gender } from "@/shared/domain/gender"

type CampScope = { organizationId: string; eventId: string }
type CampState = {
  termId: string
  rooms: { id: string; name: string }[]
  applications: { id: string; gender: Gender; applicationTermId: string }[]
}

export async function loadSummerCamp(tx: Transaction, scope: CampScope): Promise<CampState> {
  const db = prismaTransaction(tx)
  const term = await db.term.findFirstOrThrow({
    where: scope,
    select: { id: true, rooms: { select: { id: true, name: true } } },
  })
  const applications = await db.application.findMany({
    where: scope,
    orderBy: { number: "asc" },
    select: {
      id: true,
      gender: true,
      terms: { where: { termId: term.id }, select: { id: true } },
    },
  })
  return {
    termId: term.id,
    rooms: term.rooms,
    applications: applications.map(({ id, gender, terms }) => ({
      id,
      gender,
      applicationTermId: terms[0]!.id,
    })),
  }
}

type CampStay = {
  assignments: { applicationTermId: string; roomId: string; isLocked: boolean }[]
  room: { id: string; isLocked: boolean }
  change: {
    applicationTermId: string
    fromStatus: "CONFIRMED"
    toStatus: "CANCELLED"
    changedById: string
  }
}

export async function saveCampStay(
  tx: Transaction,
  organizationId: string,
  { assignments, room, change }: CampStay,
): Promise<void> {
  const db = prismaTransaction(tx)
  await db.roomAssignment.createMany({
    data: assignments.map((row) => ({ organizationId, ...row })),
  })
  await db.room.update({
    where: { id: room.id, organizationId },
    data: { isLocked: room.isLocked },
  })
  await db.applicationTerm.update({
    where: { id: change.applicationTermId, organizationId },
    data: { status: change.toStatus },
  })
  await db.applicationTermStatusChange.create({ data: { organizationId, ...change } })
}

export async function addMealOption(
  tx: Transaction,
  data: CampScope & { name: string; position: number },
): Promise<string> {
  return (await prismaTransaction(tx).mealOption.create({ data, select: { id: true } })).id
}

export async function saveCampDiet(
  tx: Transaction,
  data: {
    organizationId: string
    applicationId: string
    optionId: string
    allergies?: string
    actorId: string
    actorName: string
    kind: "ENTERED"
    subject: "MEALS"
  },
): Promise<void> {
  const db = prismaTransaction(tx)
  const { optionId, allergies, ...log } = data
  await db.application.update({
    where: { id: log.applicationId, organizationId: log.organizationId },
    data: { allergies, mealOptions: { connect: { id: optionId } } },
  })
  await db.healthAccessLog.create({ data: log })
}

export type CampMember = {
  name: string
  function: string
  gender: Gender
  email: string
  roomId?: string
  optionId?: string
  allergies?: string
}

export async function addCampMember(
  tx: Transaction,
  scope: CampScope,
  termId: string,
  { roomId, optionId, ...member }: CampMember,
): Promise<void> {
  const { organizationId } = scope
  await prismaTransaction(tx).teamMember.create({
    data: {
      ...scope,
      ...member,
      mealOptions: optionId ? { connect: { id: optionId } } : undefined,
      terms: {
        create: {
          organizationId,
          termId,
          roomAssignment: roomId ? { create: { organizationId, roomId } } : undefined,
        },
      },
    },
  })
}

export async function addCampDocument(
  tx: Transaction,
  data: {
    eventId: string
    name: string
    dueDate: Date
    formFileName: string
    formContentType: string
    formData: Uint8Array<ArrayBuffer>
    acceptsUpload: boolean
    position: number
  },
): Promise<string> {
  return (await prismaTransaction(tx).eventDocument.create({ data, select: { id: true } })).id
}

type CampSubmission = { applicationId: string; eventDocumentId: string } & (
  | { paperSubmittedAt: Date; paperSubmittedById: string }
  | {
      fileName: string
      contentType: string
      data: Uint8Array<ArrayBuffer>
      uploadedAt: Date
      status: "PENDING_REVIEW" | "RETURNED"
      returnReason?: string
      decidedAt?: Date
      decidedById?: string
    }
)

export async function saveCampSubmissions(tx: Transaction, data: CampSubmission[]): Promise<void> {
  await prismaTransaction(tx).applicationDocument.createMany({ data })
}
