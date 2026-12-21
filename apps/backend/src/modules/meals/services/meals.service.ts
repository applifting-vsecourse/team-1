import { randomUUID } from "node:crypto"
import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { editorOf } from "@/modules/applications/domain/application-scope"
import {
  hasMealRestriction,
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
  namedApplicationIds,
  OrganizerMeals,
  OwnMeals,
  SelectionInput,
} from "@/modules/meals/domain/meals"
import { MealsRepository } from "@/modules/meals/repositories/meals.repository"
import { Identity } from "@/shared/auth/domain/identity"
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
  ) {}

  async listOptions(user: Identity, eventId: string): Promise<MealOption[]> {
    await this.organizationAccess.assertCanAccessEvent(user, eventId)
    return this.meals.listOptions(eventId)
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
    await this.meals.replaceOptions(organizationId, eventId, decision.options)
    return this.meals.listOptions(eventId)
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
  ): Promise<KitchenTermSummary[]> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const data = await this.meals.kitchenData(organizationId, eventId)
    if (!data) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const summary = kitchenSummary(data.terms, data.options, data.meals, termId)
    // Recorded before the names leave the server: when the record fails, they are not shown.
    await this.recordSummary(user, organizationId, summary, termId, "VIEWED")
    return summary
  }

  /**
   * The client prints and exports; the server records it for the applications of the summary it printed, which can
   * differ from the current one when a restriction changed meanwhile.
   */
  async recordSummaryAction(
    user: Identity,
    eventId: string,
    termId: string,
    action: SummaryAction,
    applicationIds: string[],
  ): Promise<void> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const data = await this.meals.kitchenData(organizationId, eventId)
    if (!data) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const summary = kitchenSummary(data.terms, data.options, data.meals, termId)
    if (!summary.some((term) => term.termId === termId)) {
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    }
    const known = await this.meals.applicationIdsOfEvent(organizationId, eventId, applicationIds)
    if (known.length !== new Set(applicationIds).size) {
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    }
    await this.access.record(
      user,
      summaryActionKind(action),
      "KITCHEN_SUMMARY",
      known.map((applicationId) => ({ organizationId, applicationId, termId })),
    )
  }

  private async recordSummary(
    user: Identity,
    organizationId: string,
    summary: KitchenTermSummary[],
    termId: string | undefined,
    kind: "VIEWED" | "PRINTED" | "EXPORTED",
  ): Promise<void> {
    const named = summary.find((term) => term.termId === (termId ?? summary[0]?.termId))
    if (!named) return
    await this.access.record(
      user,
      kind,
      "KITCHEN_SUMMARY",
      namedApplicationIds(named).map((applicationId) => ({
        organizationId,
        applicationId,
        termId: named.termId,
      })),
    )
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

  async termRoster(user: Identity, eventId: string, termId: string): Promise<OrganizerMeals[]> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const roster = await this.meals.termRoster(organizationId, eventId, termId)
    if (!roster) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    await this.recordMealsViewed(user, organizationId, roster)
    return roster
  }

  async saveOrganizerMeals(
    user: Identity,
    eventId: string,
    id: string,
    input: SelectionInput,
  ): Promise<OrganizerMeals> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    return this.meals.saveOrganizerSelection(organizationId, eventId, id, input, editorOf(user))
  }

  /** Someone else's application and a missing one look the same: 403 with no content. */
  async getOwn(user: Identity, applicationId: string): Promise<OwnMeals> {
    const meals = await this.meals.findOfUser(user.id, applicationId)
    if (!meals) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Not your application")
    return meals
  }

  async saveOwn(user: Identity, applicationId: string, input: SelectionInput): Promise<OwnMeals> {
    const current = await this.getOwn(user, applicationId)
    if (!current.editable) throw new AppException(HttpStatus.CONFLICT, "MEALS_EDIT_CLOSED")
    const decision = decideSelection(input, current.options)
    if (decision.kind === "invalid") {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Invalid meal selection")
    }
    await this.meals.saveSelection(
      applicationId,
      decision.optionIds,
      decision.allergies,
      decision.specialRequest,
      decision.noRestrictions,
      editorOf(user),
    )
    return this.getOwn(user, applicationId)
  }
}
