import { createHmac, randomUUID, timingSafeEqual } from "node:crypto"
import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  hasMealRestriction,
  mealsWrite,
  SummaryAction,
  summaryActionKind,
} from "@/modules/health-access/domain/health-access"
import { HealthAccessService } from "@/modules/health-access/services/health-access.service"
import {
  defaultTermMeal,
  isValidMealInterval,
  MealChange,
  MealSchedule,
  planMealChange,
  TermMealBounds,
} from "@/modules/meals/domain/meal-schedule"
import {
  decideOptions,
  decideSelection,
  kitchenSummary,
  KitchenTermSummary,
  MealOption,
  MealOptionInput,
  mealRoster,
  MealRoster,
  MealRosterFilter,
  MealSelectionScope,
  namedApplicationIds,
  namedTeamMemberIds,
  OrganizerMeals,
  OwnMeals,
  planMealOptionReplacement,
  SelectionInput,
} from "@/modules/meals/domain/meals"
import { MealsRepository } from "@/modules/meals/repositories/meals.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { Config } from "@/shared/config/config.service"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

/**
 * US-64: the organizer defines the meal restrictions of an event, the account that submitted the
 * application ticks them for the participant and writes the allergies, the organizer reads the
 * counts per term for the kitchen.
 */
@Injectable()
export class MealsService {
  constructor(
    private readonly meals: MealsRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
    private readonly access: HealthAccessService,
    config: Config,
  ) {
    this.summaryProofKey = createHmac("sha256", config.betterAuthSecret)
      .update("togena:kitchen-summary-proof:v1")
      .digest()
  }

  private readonly summaryProofKey: Buffer

  async listOptions(user: Identity, eventId: string): Promise<MealOption[]> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    return this.meals.listOptions(organizationId, eventId)
  }

  async saveOptions(
    user: Identity,
    eventId: string,
    inputs: MealOptionInput[],
  ): Promise<MealOption[]> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const decision = decideOptions(inputs)
    if (decision.kind === "invalid") {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Invalid meal options")
    }
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.meals.listOptions(organizationId, eventId, tx)
      const { options, removedIds, changedIds } = planMealOptionReplacement(
        current,
        decision.options,
      )
      const affected = changedIds.length
        ? await this.meals.applicationsWithMealOptions(tx, organizationId, eventId, changedIds)
        : []
      // Removing an option takes it from the team members who had it ticked, with no edit of the member.
      const affectedMembers = changedIds.length
        ? await this.meals.touchTeamMembersWithMealOptions(tx, organizationId, eventId, changedIds)
        : []
      await this.meals.replaceOptions(tx, organizationId, eventId, options, removedIds)
      await this.access.record(
        user,
        "CHANGED",
        "MEALS",
        [
          ...affected.map((applicationId) => ({ organizationId, applicationId })),
          ...affectedMembers.map(({ id, name }) => ({
            organizationId,
            teamMemberId: id,
            teamMemberName: name,
          })),
        ],
        tx,
      )
      return this.meals.listOptions(organizationId, eventId, tx)
    })
  }

  async mealSchedule(user: Identity, eventId: string): Promise<MealSchedule> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const schedule = await this.meals.mealSchedule(organizationId, eventId)
    if (!schedule) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    return { ...schedule, defaultMealId: defaultTermMeal(schedule.meals)?.id ?? null }
  }

  async changeScheduledMeal(user: Identity, eventId: string, change: MealChange): Promise<void> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.meals.scheduledMeals(tx, organizationId, eventId)
      if (!current) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      const plan = planMealChange(current, change, randomUUID)
      if (plan.kind === "missing") throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (plan.kind === "invalid")
        throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
      if (change.kind === "delete") {
        await this.meals.clearTermMealReferences(tx, organizationId, eventId, change.id)
      }
      const bounds = await this.meals.singleDayMealBounds(tx, organizationId, eventId)
      if (bounds.some((entry) => !isValidMealInterval(plan.meals, entry, true))) {
        throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
      }
      await this.meals.writeSchedule(tx, organizationId, eventId, plan.meals)
    })
  }

  async saveTermMealBounds(
    user: Identity,
    eventId: string,
    termId: string,
    bounds: TermMealBounds,
  ): Promise<void> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const meals = await this.meals.scheduledMeals(tx, organizationId, eventId)
      const term = await this.meals.termMealDates(tx, organizationId, eventId, termId)
      if (!meals || !term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (!isValidMealInterval(meals, bounds, +term.startsOn === +term.endsOn)) {
        throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
      }
      await this.meals.saveTermMealBounds(tx, organizationId, eventId, termId, bounds)
    })
  }

  async assertCanUseSingleDay(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    termId: string,
  ): Promise<void> {
    const meals = await this.meals.scheduledMeals(tx, organizationId, eventId)
    const term = await this.meals.termMealDates(tx, organizationId, eventId, termId)
    if (!meals || !term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    if (!isValidMealInterval(meals, term, true)) {
      throw new AppException(HttpStatus.CONFLICT, "TERM_MEAL_ORDER_INVALID")
    }
  }

  async kitchenSummary(
    user: Identity,
    eventId: string,
    termId?: string,
    includeRestrictions = true,
  ): Promise<(KitchenTermSummary & { snapshotProof: string | null })[]> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const data = await this.meals.kitchenData(organizationId, eventId)
    if (!data) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")

    const namedTermId = includeRestrictions
      ? ((data.terms.find((term) => term.termId === termId) ?? data.terms[0])?.termId ?? null)
      : null
    const summary = kitchenSummary(data.terms, data.options, data.meals, namedTermId)
    const named = summary.find((term) => term.termId === namedTermId)
    const applicationIds = named ? namedApplicationIds(named) : []
    const teamMemberIds = named ? namedTeamMemberIds(named) : []
    // Record the view before handing the named data to the organizer.
    await this.access.record(user, "VIEWED", "KITCHEN_SUMMARY", [
      ...applicationIds.map((applicationId) => ({
        organizationId,
        applicationId,
        termId: namedTermId,
      })),
      ...(named?.team ?? []).map((member) => ({
        organizationId,
        teamMemberId: member.id,
        teamMemberName: member.name,
        termId: namedTermId,
      })),
    ])
    return summary.map((term) => ({
      ...term,
      snapshotProof:
        term === named
          ? this.summaryProof(
              user.id,
              organizationId,
              eventId,
              term.termId,
              applicationIds,
              teamMemberIds,
            ).toString("hex")
          : null,
    }))
  }

  /** The audit targets must be the ones named in the issued summary, even after a restriction changes. */
  async recordSummaryAction(
    user: Identity,
    eventId: string,
    termId: string,
    action: SummaryAction,
    applicationIds: string[],
    teamMemberIds: string[],
    snapshotProof: string,
  ): Promise<void> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const expected = this.summaryProof(
      user.id,
      organizationId,
      eventId,
      termId,
      applicationIds,
      teamMemberIds,
    )
    const provided = Buffer.from(snapshotProof, "hex")
    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    }
    if (!(await this.meals.hasActiveTerm(organizationId, eventId, termId))) {
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    }
    const known = await this.meals.applicationIdsOfEvent(organizationId, eventId, applicationIds)
    const knownMembers = await this.meals.teamMemberIdsOfEvent(
      organizationId,
      eventId,
      teamMemberIds,
    )
    if (known.length !== applicationIds.length || knownMembers.length !== teamMemberIds.length) {
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    }
    await this.access.record(user, summaryActionKind(action), "KITCHEN_SUMMARY", [
      ...known.map((applicationId) => ({ organizationId, applicationId, termId })),
      ...knownMembers.map(({ id, name }) => ({
        organizationId,
        teamMemberId: id,
        teamMemberName: name,
        termId,
      })),
    ])
  }

  private summaryProof(
    userId: string,
    organizationId: string,
    eventId: string,
    termId: string,
    applicationIds: string[],
    teamMemberIds: string[],
  ): Buffer {
    return createHmac("sha256", this.summaryProofKey)
      .update(
        JSON.stringify([
          userId,
          organizationId,
          eventId,
          termId,
          [...applicationIds].sort(),
          [...teamMemberIds].sort(),
        ]),
      )
      .digest()
  }

  async organizerMeals(user: Identity, eventId: string, id: string): Promise<OrganizerMeals> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const record = await this.meals.organizerMeals(organizationId, eventId, id)
    if (!record) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    await this.recordMealsViewed(user, organizationId, [record])
    return record
  }

  /** The state for the row of the detail: no restriction text leaves, so nothing is logged. */
  async organizerMealState(
    user: Identity,
    eventId: string,
    id: string,
  ): Promise<{
    applicationId: string
    firstName: string
    lastName: string
    state: "none" | "restricted" | "missing"
    editable: boolean
  }> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const record = await this.meals.organizerMeals(organizationId, eventId, id)
    if (!record) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const restricted = hasMealRestriction({
      optionIds: record.selectedOptionIds,
      allergies: record.allergies,
      specialRequest: record.specialRequest,
    })
    return {
      applicationId: record.applicationId,
      firstName: record.firstName,
      lastName: record.lastName,
      state: record.noRestrictions ? "none" : restricted ? "restricted" : "missing",
      editable: record.editable,
    }
  }

  private async recordMealsViewed(
    user: Identity,
    organizationId: string,
    records: OrganizerMeals[],
  ): Promise<void> {
    await this.access.record(
      user,
      "VIEWED",
      "MEALS",
      records
        .filter((record) =>
          hasMealRestriction({
            optionIds: record.selectedOptionIds,
            allergies: record.allergies,
            specialRequest: record.specialRequest,
          }),
        )
        .map(({ applicationId }) => ({ organizationId, applicationId })),
    )
  }

  async termRoster(
    user: Identity,
    eventId: string,
    termId: string,
    query: string,
    filter: MealRosterFilter,
  ): Promise<MealRoster> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const roster = await this.meals.termRoster(organizationId, eventId, termId)
    if (!roster) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const result = mealRoster(roster, query, filter)
    await this.access.record(
      user,
      "VIEWED",
      "MEALS",
      result.rows
        .filter(({ restrictions }) => restrictions.length > 0)
        .map(({ applicationId }) => ({ organizationId, applicationId })),
    )
    return result
  }

  async saveOrganizerMeals(
    user: Identity,
    eventId: string,
    id: string,
    input: SelectionInput,
  ): Promise<OrganizerMeals> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    return this.unitOfWork.forEvent(eventId, (tx) =>
      this.saveSelection(tx, user, id, { organizationId, eventId }, input),
    )
  }

  /** Someone else's application and a missing one look the same: 403 with no content. */
  async getOwn(user: Identity, applicationId: string): Promise<OwnMeals> {
    const meals = await this.meals.findOfUser(user.id, applicationId)
    if (!meals) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Not your application")
    return meals
  }

  async saveOwn(user: Identity, applicationId: string, input: SelectionInput): Promise<OwnMeals> {
    const eventId = await this.meals.findEventId(user.id, applicationId)
    if (!eventId) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Not your application")
    return this.unitOfWork.forEvent(eventId, (tx) =>
      this.saveSelection(tx, user, applicationId, { userId: user.id }, input),
    )
  }

  private async saveSelection(
    tx: Transaction,
    user: Identity,
    applicationId: string,
    scope: MealSelectionScope,
    input: SelectionInput,
  ): Promise<OwnMeals> {
    const current = await this.meals.selectionForUpdate(tx, applicationId, scope)
    if (!current) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const { organizationId, record } = current
    if (!record.editable) throw new AppException(HttpStatus.CONFLICT, "MEALS_EDIT_CLOSED")

    const selection = decideSelection(input, record.options)
    if (selection.kind === "invalid") {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Invalid meal selection")
    }
    const kind = mealsWrite({ ...record, optionIds: record.selectedOptionIds }, selection)
    const saved = await this.meals.writeSelection(
      tx,
      applicationId,
      organizationId,
      selection,
      record.options,
    )
    if (kind) {
      await this.access.record(user, kind, "MEALS", [{ organizationId, applicationId }], tx)
    }
    return saved
  }
}
