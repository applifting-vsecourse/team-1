import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { isMealsEditable } from "@/modules/applications/domain/edit-window"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import {
  MealScheduleTerm,
  orderedMeals,
  ScheduledMeal,
  TermMealBounds,
} from "@/modules/meals/domain/meal-schedule"
import {
  KitchenTermInput,
  MealOption,
  MealOptionInput,
  MealSelectionScope,
  OrganizerMeals,
  OwnMeals,
  SelectionDecision,
} from "@/modules/meals/domain/meals"
import { toPragueWallTime } from "@/shared/domain/prague-wall-time"
import { isoDate } from "@/shared/utils/iso-date"
import { Injectable } from "@nestjs/common"

const scheduleSelect = { mealSchedule: true } as const
const termMealSelect = {
  id: true,
  name: true,
  startsOn: true,
  endsOn: true,
  firstMealId: true,
  lastMealId: true,
} as const

function readSchedule(row: { mealSchedule: Prisma.JsonValue }): ScheduledMeal[] {
  // The migration and the writes in this repository share the same schedule structure.
  return orderedMeals(row.mealSchedule as ScheduledMeal[])
}

async function scopedEvent(
  client: Prisma.TransactionClient,
  organizationId: string,
  eventId: string,
) {
  const event = await client.event.findUnique({
    where: { id: eventId, organizationId },
    select: scheduleSelect,
  })
  return event && readSchedule(event)
}

const ownSelect = {
  id: true,
  organizationId: true,
  eventId: true,
  firstName: true,
  lastName: true,
  allergies: true,
  specialRequest: true,
  noMealRestrictions: true,
  event: { select: { name: true } },
  mealOptions: { select: { id: true } },
  terms: { select: { status: true, term: { select: { endsOn: true, cancelledAt: true } } } },
} as const

const organizerSelect = ownSelect

function mealRecord(
  row: Prisma.ApplicationGetPayload<{ select: typeof ownSelect }>,
  options: MealOption[],
): OwnMeals {
  return {
    applicationId: row.id,
    eventName: row.event.name,
    firstName: row.firstName,
    lastName: row.lastName,
    options,
    selectedOptionIds: row.mealOptions.map((option) => option.id),
    allergies: row.allergies,
    specialRequest: row.specialRequest,
    noRestrictions: row.noMealRestrictions,
    // One rule for both roles and the server (D-192): until the last term that is not cancelled is over.
    editable: isMealsEditable(
      row.terms.map(({ status, term }) => ({
        status,
        endsOn: term.endsOn,
        cancelledAt: term.cancelledAt,
      })),
      todayInPrague(new Date()),
    ),
  }
}

const organizerRecord = mealRecord

/** The only place of the meal restrictions that touches the database. */
@Injectable()
export class MealsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async kitchenData(
    organizationId: string,
    eventId: string,
  ): Promise<{ meals: ScheduledMeal[]; terms: KitchenTermInput[]; options: MealOption[] } | null> {
    return this.prisma.$transaction(
      async (tx) => {
        const meals = await scopedEvent(tx, organizationId, eventId)
        if (!meals) return null
        return {
          meals,
          terms: await this.kitchenTerms(tx, organizationId, eventId),
          options: await this.optionsIn(tx, organizationId, eventId),
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    )
  }

  async mealSchedule(
    organizationId: string,
    eventId: string,
  ): Promise<{ meals: ScheduledMeal[]; terms: MealScheduleTerm[] } | null> {
    return this.prisma.$transaction(
      async (tx) => {
        const meals = await scopedEvent(tx, organizationId, eventId)
        if (!meals) return null
        const terms = await tx.term.findMany({
          where: { organizationId, eventId, cancelledAt: null },
          orderBy: [{ startsOn: "asc" }, { number: "asc" }],
          select: termMealSelect,
        })
        return {
          meals,
          terms: terms.map(({ id, name, startsOn, endsOn, firstMealId, lastMealId }) => ({
            termId: id,
            name,
            startsOn: isoDate(startsOn),
            endsOn: isoDate(endsOn),
            firstMealId,
            lastMealId,
          })),
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    )
  }

  async scheduledMeals(
    tx: Transaction,
    organizationId: string,
    eventId: string,
  ): Promise<ScheduledMeal[] | null> {
    return scopedEvent(prismaTransaction(tx), organizationId, eventId)
  }

  async singleDayMealBounds(
    tx: Transaction,
    organizationId: string,
    eventId: string,
  ): Promise<TermMealBounds[]> {
    const client = prismaTransaction(tx)
    return client.term.findMany({
      where: {
        organizationId,
        eventId,
        cancelledAt: null,
        startsOn: { equals: client.term.fields.endsOn },
      },
      select: { firstMealId: true, lastMealId: true },
    })
  }

  async termMealDates(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    termId: string,
  ): Promise<(TermMealBounds & { startsOn: Date; endsOn: Date }) | null> {
    return prismaTransaction(tx).term.findUnique({
      where: { id: termId, organizationId, eventId, cancelledAt: null },
      select: { startsOn: true, endsOn: true, firstMealId: true, lastMealId: true },
    })
  }

  async clearTermMealReferences(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    mealId: string,
  ): Promise<void> {
    const client = prismaTransaction(tx)
    const where = { organizationId, eventId }
    await client.term.updateMany({
      where: { ...where, firstMealId: mealId },
      data: { firstMealId: null },
    })
    await client.term.updateMany({
      where: { ...where, lastMealId: mealId },
      data: { lastMealId: null },
    })
  }

  async writeSchedule(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    meals: ScheduledMeal[],
  ): Promise<void> {
    await prismaTransaction(tx).event.update({
      where: { id: eventId, organizationId },
      data: { mealSchedule: meals },
    })
  }

  async saveTermMealBounds(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    termId: string,
    bounds: TermMealBounds,
  ): Promise<void> {
    await prismaTransaction(tx).term.update({
      where: { id: termId, organizationId, eventId, cancelledAt: null },
      data: bounds,
    })
  }

  async listOptions(
    organizationId: string,
    eventId: string,
    tx?: Transaction,
  ): Promise<MealOption[]> {
    return this.optionsIn(tx ? prismaTransaction(tx) : this.prisma, organizationId, eventId)
  }

  private async optionsIn(
    client: Prisma.TransactionClient,
    organizationId: string,
    eventId: string,
  ): Promise<MealOption[]> {
    return client.mealOption.findMany({
      where: { organizationId, eventId },
      orderBy: { position: "asc" },
      select: { id: true, name: true },
    })
  }

  async applicationsWithMealOptions(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    optionIds: string[],
  ): Promise<string[]> {
    const rows = await prismaTransaction(tx).application.findMany({
      where: { organizationId, eventId, mealOptions: { some: { id: { in: optionIds } } } },
      select: { id: true },
    })
    return rows.map(({ id }) => id)
  }

  // Renames and cascading deletes bypass the member update, so invalidate open meal editors here.
  async touchTeamMembersWithMealOptions(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    optionIds: string[],
  ): Promise<{ id: string; name: string }[]> {
    return prismaTransaction(tx).teamMember.updateManyAndReturn({
      where: { organizationId, eventId, mealOptions: { some: { id: { in: optionIds } } } },
      data: { updatedAt: new Date() },
      select: { id: true, name: true },
    })
  }

  async replaceOptions(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    options: MealOptionInput[],
    removedIds: string[],
  ): Promise<void> {
    const client = prismaTransaction(tx)
    if (removedIds.length > 0) {
      // Deleting an option cascades to its application selections.
      await client.mealOption.deleteMany({
        where: { organizationId, eventId, id: { in: removedIds } },
      })
    }
    for (const [position, { id, name }] of options.entries()) {
      if (id) {
        await client.mealOption.update({
          where: { id, organizationId, eventId },
          data: { name, position },
        })
      } else {
        await client.mealOption.create({ data: { organizationId, eventId, name, position } })
      }
    }
  }

  /** `null` when the application does not exist or is not attached to this account. */
  async findOfUser(userId: string, applicationId: string): Promise<OwnMeals | null> {
    const row = await this.prisma.application.findFirst({
      where: { id: applicationId, userId },
      select: ownSelect,
    })
    return row && mealRecord(row, await this.listOptions(row.organizationId, row.eventId))
  }

  async organizerMeals(
    organizationId: string,
    eventId: string,
    id: string,
  ): Promise<OrganizerMeals | null> {
    const row = await this.prisma.application.findFirst({
      where: { id, organizationId, eventId },
      select: organizerSelect,
    })
    return row && organizerRecord(row, await this.listOptions(organizationId, eventId))
  }

  async termRoster(
    organizationId: string,
    eventId: string,
    termId: string,
  ): Promise<OrganizerMeals[] | null> {
    const term = await this.prisma.term.findFirst({
      where: { id: termId, organizationId, eventId, cancelledAt: null },
      select: {
        applicationTerms: {
          where: { status: "CONFIRMED", application: { organizationId, eventId } },
          select: { application: { select: organizerSelect } },
          orderBy: [
            { application: { lastName: "asc" } },
            { application: { firstName: "asc" } },
            { applicationId: "asc" },
          ],
        },
      },
    })
    if (!term) return null
    const options = await this.listOptions(organizationId, eventId)
    return term.applicationTerms.map(({ application }) => organizerRecord(application, options))
  }

  async hasActiveTerm(organizationId: string, eventId: string, termId: string): Promise<boolean> {
    return (
      (await this.prisma.term.findUnique({
        where: { id: termId, organizationId, eventId, cancelledAt: null },
        select: { id: true },
      })) !== null
    )
  }

  /**
   * Those of `ids` that are members of the organizing team of this event of this organization. A printed or exported
   * summary names its members itself, so the server checks they belong to the event before it writes their records.
   */
  async teamMemberIdsOfEvent(
    organizationId: string,
    eventId: string,
    ids: string[],
  ): Promise<{ id: string; name: string }[]> {
    return this.prisma.teamMember.findMany({
      where: { id: { in: ids }, organizationId, eventId },
      select: { id: true, name: true },
    })
  }

  /** Those of `ids` that are applications of this event of this organization. */
  async applicationIdsOfEvent(
    organizationId: string,
    eventId: string,
    ids: string[],
  ): Promise<string[]> {
    const rows = await this.prisma.application.findMany({
      where: { id: { in: ids }, organizationId, eventId },
      select: { id: true },
    })
    return rows.map(({ id }) => id)
  }

  async selectionForUpdate(
    tx: Transaction,
    id: string,
    scope: MealSelectionScope,
  ): Promise<{ organizationId: string; record: OwnMeals } | null> {
    const client = prismaTransaction(tx)
    // Meal writes take the event lock first so option removal cannot race with a new selection.
    const owner =
      "userId" in scope
        ? Prisma.sql`"userId" = ${scope.userId}`
        : Prisma.sql`"organizationId" = ${scope.organizationId} AND "eventId" = ${scope.eventId}`
    await client.$queryRaw`SELECT id FROM application WHERE id = ${id} AND ${owner} FOR UPDATE`
    const row = await client.application.findUnique({ where: { id, ...scope }, select: ownSelect })
    if (!row) return null
    const options = await this.optionsIn(client, row.organizationId, row.eventId)
    return { organizationId: row.organizationId, record: mealRecord(row, options) }
  }

  async writeSelection(
    tx: Transaction,
    id: string,
    organizationId: string,
    selection: Extract<SelectionDecision, { kind: "ok" }>,
    options: MealOption[],
  ): Promise<OwnMeals> {
    const row = await prismaTransaction(tx).application.update({
      where: { id, organizationId },
      select: ownSelect,
      data: {
        allergies: selection.allergies,
        specialRequest: selection.specialRequest,
        noMealRestrictions: selection.noRestrictions,
        mealOptions: { set: selection.optionIds.map((optionId) => ({ id: optionId })) },
      },
    })
    return mealRecord(row, options)
  }

  async findEventId(userId: string, applicationId: string): Promise<string | null> {
    const row = await this.prisma.application.findFirst({
      where: { id: applicationId, userId },
      select: { eventId: true },
    })
    return row?.eventId ?? null
  }

  /** Active terms of the event with the applications confirmed in them. */
  private async kitchenTerms(
    tx: Prisma.TransactionClient,
    organizationId: string,
    eventId: string,
  ): Promise<KitchenTermInput[]> {
    const terms = await tx.term.findMany({
      where: { organizationId, eventId, cancelledAt: null },
      orderBy: [{ startsOn: "asc" }, { number: "asc" }],
      select: {
        ...termMealSelect,
        teamMemberTerms: {
          select: {
            teamMember: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                allergies: true,
                mealOptions: { select: { id: true } },
              },
            },
          },
        },
        applicationTerms: {
          where: { status: "CONFIRMED" },
          select: {
            lateArrivalAt: true,
            earlyDepartureAt: true,
            application: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                allergies: true,
                specialRequest: true,
                noMealRestrictions: true,
                mealOptions: { select: { id: true } },
              },
            },
          },
        },
      },
    })
    return terms.map((term) => ({
      termId: term.id,
      name: term.name,
      startsOn: term.startsOn,
      endsOn: term.endsOn,
      firstMealId: term.firstMealId,
      lastMealId: term.lastMealId,
      people: [
        ...term.applicationTerms.map(({ application, lateArrivalAt, earlyDepartureAt }) => ({
          applicationId: application.id,
          firstName: application.firstName,
          lastName: application.lastName,
          email: application.email,
          phone: application.phone,
          allergies: application.allergies,
          specialRequest: application.specialRequest,
          noRestrictions: application.noMealRestrictions,
          optionIds: application.mealOptions.map((option) => option.id),
          lateArrival: lateArrivalAt && toPragueWallTime(lateArrivalAt),
          earlyDeparture: earlyDepartureAt && toPragueWallTime(earlyDepartureAt),
        })),
        // The team eats too (D-372); nothing says they arrive late or leave early.
        ...term.teamMemberTerms.map(({ teamMember }) => ({
          applicationId: `team-${teamMember.id}`,
          teamMemberId: teamMember.id,
          firstName: teamMember.name,
          lastName: "",
          email: teamMember.email ?? "",
          phone: teamMember.phone,
          allergies: teamMember.allergies,
          specialRequest: null,
          noRestrictions: false,
          optionIds: teamMember.mealOptions.map((option) => option.id),
          lateArrival: null,
          earlyDeparture: null,
          isTeam: true,
        })),
      ],
    }))
  }
}
