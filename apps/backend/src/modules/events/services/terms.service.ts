import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { editorOf } from "@/modules/applications/domain/application-scope"
import { LaunchChoice } from "@/modules/applications/domain/registration-launch"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { EventSetupService } from "@/modules/applications/services/event-setup.service"
import { TermStatusService } from "@/modules/applications/services/term-status.service"
import {
  EventTerm,
  isValidTermPeriod,
  isWithinMaxTermLength,
  NewTermInput,
  sortTerms,
  TermInput,
} from "@/modules/events/domain/event-term"
import { newTermPaymentDate } from "@/modules/events/domain/payment-period"
import {
  firstNewTermNumber,
  NumberedTermInput,
  planTermDuplication,
  priceSelectionError,
  TermSelectionError,
} from "@/modules/events/domain/term-batch"
import { TermsRepository } from "@/modules/events/repositories/terms.repository"
import { MealsService } from "@/modules/meals/services/meals.service"
import { StayService } from "@/modules/participants/services/stay.service"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class TermsService {
  constructor(
    private readonly repository: TermsRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly termStatus: TermStatusService,
    private readonly unitOfWork: UnitOfWork,
    private readonly meals: MealsService,
    private readonly stays: StayService,
    private readonly eventSetup: EventSetupService,
  ) {}

  /** Active terms by date first, then the cancelled ones by date. */
  async list(user: Identity, eventId: string): Promise<EventTerm[]> {
    await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const terms = await this.repository.findByEvent(eventId)
    return [
      ...sortTerms(terms.filter((term) => !term.cancelledAt)),
      ...sortTerms(terms.filter((term) => term.cancelledAt)),
    ]
  }

  async create(
    user: Identity,
    eventId: string,
    { registrationAt, previousRegistrationAt, ...input }: NewTermInput & LaunchChoice,
  ): Promise<EventTerm> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const term = this.validated(input)
    const launch = { registrationAt, previousRegistrationAt }
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const [numberedTerm] = await this.newTerms(tx, organizationId, eventId, [term])
      await this.eventSetup.preserveCompletedSetup(tx, eventId, organizationId)
      await this.eventSetup.rescheduleForNewStarts(tx, eventId, [term.startsOn], launch)
      return this.repository.create(tx, organizationId, eventId, numberedTerm)
    })
  }

  async createSeries(
    user: Identity,
    eventId: string,
    inputs: NewTermInput[],
    launch?: LaunchChoice,
  ): Promise<void> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const terms = inputs.map((input) => this.validated(input))
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const numberedTerms = await this.newTerms(tx, organizationId, eventId, terms)
      await this.eventSetup.preserveCompletedSetup(tx, eventId, organizationId)
      const starts = terms.map(({ startsOn }) => startsOn)
      await this.eventSetup.rescheduleForNewStarts(tx, eventId, starts, launch)
      await this.repository.createSeries(tx, organizationId, eventId, numberedTerms)
    })
  }

  async duplicate(
    user: Identity,
    eventId: string,
    termId: string,
    { registrationAt, previousRegistrationAt, ...input }: NewTermInput & LaunchChoice,
    includeExtraBeds: boolean,
  ): Promise<EventTerm> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const term = this.validated(input)
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const source = await this.repository.findDuplicationSource(
        tx,
        organizationId,
        eventId,
        termId,
      )
      const plan = planTermDuplication(source, includeExtraBeds)
      if ("error" in plan) throw this.selectionException(plan.error)

      const [numberedTerm] = await this.newTerms(tx, organizationId, eventId, [term])
      // An overdue schedule launches first; there is nothing left to move then.
      await this.eventSetup.launchDueRegistration(tx, eventId)
      const launch = { registrationAt, previousRegistrationAt }
      await this.eventSetup.rescheduleForNewStarts(tx, eventId, [term.startsOn], launch)
      const created = await this.repository.create(
        tx,
        organizationId,
        eventId,
        numberedTerm,
        plan.roomSetup,
      )
      await this.eventSetup.launchDueRegistration(tx, eventId)
      return created
    })
  }

  async updatePrices(
    user: Identity,
    eventId: string,
    termIds: string[],
    priceCzk: number,
  ): Promise<void> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const terms = await this.repository.findPriceSelection(tx, organizationId, eventId, termIds)
      const error = priceSelectionError(terms, termIds.length)
      if (error) throw this.selectionException(error)

      // Already submitted applications keep the price stored at submission (D-258).
      await this.repository.updatePrices(tx, organizationId, eventId, termIds, priceCzk)
    })
  }

  async update(
    user: Identity,
    eventId: string,
    termId: string,
    { registrationAt, previousRegistrationAt, ...input }: NewTermInput & LaunchChoice,
  ): Promise<EventTerm> {
    const { organizationId } = await this.organizationAccess.assertCanAccessEvent(user, eventId)
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.repository.findForUpdate(tx, organizationId, eventId, termId)
      if (!current) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (current.cancelledAt) throw new AppException(HttpStatus.CONFLICT, "TERM_CANCELLED")

      const term = this.validated(input)
      if (term.startsOn === term.endsOn) {
        await this.meals.assertCanUseSingleDay(tx, organizationId, eventId, termId)
      }
      const today = todayInPrague(new Date()).toISOString().slice(0, 10)
      const needsDate =
        current.isPaymentDateFixed &&
        term.startsOn !== current.startsOn &&
        term.startsOn > today &&
        (!current.paymentDueOn || current.paymentDueOn >= term.startsOn)
      const replacement = newTermPaymentDate(needsDate, input.paymentDueOn, term.startsOn, today)
      if (typeof replacement === "object") {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          replacement.error,
          undefined,
          replacement.latest ? { latest: replacement.latest } : undefined,
        )
      }
      if (term.startsOn !== current.startsOn || term.endsOn !== current.endsOn) {
        await this.stays.clearOutsideTerm(tx, organizationId, termId, term, editorOf(user))
      }
      const isStartChanged = term.startsOn !== current.startsOn
      if (isStartChanged) await this.eventSetup.launchDueRegistration(tx, eventId)
      // Only a move to an earlier day can overtake the schedule (D-400), or one that brings a
      // term which had already begun, and so did not limit the launch, back into the future.
      const canOvertake = term.startsOn < current.startsOn || current.startsOn <= today
      const newStarts = canOvertake ? [term.startsOn] : []
      await this.eventSetup.rescheduleForNewStarts(tx, eventId, newStarts, {
        registrationAt,
        previousRegistrationAt,
      })
      if (!isStartChanged) {
        return this.repository.update(tx, organizationId, eventId, termId, term)
      }
      const updated = await this.repository.update(
        tx,
        organizationId,
        eventId,
        termId,
        term,
        replacement
          ? { previousDueOn: current.paymentDueOn, paymentDueOn: replacement }
          : undefined,
      )
      await this.eventSetup.launchDueRegistration(tx, eventId)
      return updated
    })
  }

  /** US-131: cancels the term (the reason is optional) and the applications in it; returns the term and their count. */
  async cancel(
    user: Identity,
    eventId: string,
    termId: string,
    reason?: string,
  ): Promise<{ term: EventTerm; cancelledApplications: number }> {
    // The reason is optional; blank is no reason, stored as null.
    const trimmed = reason?.trim() || null
    await this.activeTerm(user, eventId, termId)
    const cancelledApplications = await this.termStatus.cancelTerm(user, eventId, termId, trimmed)
    const term = await this.repository.findById(termId)
    return { term: term!, cancelledApplications }
  }

  private async newTerms(
    tx: Transaction,
    organizationId: string,
    eventId: string,
    inputs: NewTermInput[],
  ): Promise<NumberedTermInput[]> {
    const context = await this.repository.findCreationContext(tx, organizationId, eventId)
    if (!context) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    const firstNumber = firstNewTermNumber(context.lastNumber, inputs.length)
    if (firstNumber === null) throw new AppException(HttpStatus.CONFLICT, "TERM_LIMIT_REACHED")

    const today = todayInPrague(new Date()).toISOString().slice(0, 10)
    return inputs.map((input, index) => {
      const paymentDueOn = newTermPaymentDate(
        context.isPaymentDateFixed,
        input.paymentDueOn,
        input.startsOn,
        today,
      )
      if (typeof paymentDueOn === "object") {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          paymentDueOn.error,
          undefined,
          paymentDueOn.latest ? { latest: paymentDueOn.latest } : undefined,
        )
      }
      return { ...input, paymentDueOn, number: firstNumber + index }
    })
  }

  private selectionException(error: TermSelectionError): AppException {
    return new AppException(
      error === "FORBIDDEN" ? HttpStatus.FORBIDDEN : HttpStatus.CONFLICT,
      error,
    )
  }

  private validated<T extends TermInput>(input: T): T {
    // Blank is no name: stored as null, never as an empty string (D-053).
    const name = input.name?.trim() || null
    if (!isValidTermPeriod(input.startsOn, input.endsOn)) {
      throw new AppException(HttpStatus.BAD_REQUEST, "TERM_END_BEFORE_START")
    }
    if (!isWithinMaxTermLength(input.startsOn, input.endsOn)) {
      throw new AppException(HttpStatus.BAD_REQUEST, "TERM_TOO_LONG")
    }
    return { ...input, name }
  }

  /** The term of this event (any other id is the same 403 as a foreign one) that isn't cancelled. */
  private async activeTerm(user: Identity, eventId: string, termId: string): Promise<EventTerm> {
    await this.organizationAccess.assertCanAccessEvent(user, eventId)
    const term = await this.repository.findById(termId)
    if (!term || term.eventId !== eventId) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    if (term.cancelledAt) throw new AppException(HttpStatus.CONFLICT, "TERM_CANCELLED")
    return term
  }
}
