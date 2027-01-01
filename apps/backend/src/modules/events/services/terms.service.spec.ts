import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { EventSetupService } from "@/modules/applications/services/event-setup.service"
import { TermStatusService } from "@/modules/applications/services/term-status.service"
import { EventTerm } from "@/modules/events/domain/event-term"
import { TermsRepository } from "@/modules/events/repositories/terms.repository"
import { MealsService } from "@/modules/meals/services/meals.service"
import { StayService } from "@/modules/participants/services/stay.service"
import { Identity } from "@/shared/auth/domain/identity"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { mock, MockProxy } from "jest-mock-extended"
import { TermsService } from "./terms.service"

const organizer = new Identity("u1", "o@example.com", "Olga", "ORGANIZER", false)
const term = (overrides: Partial<EventTerm>): EventTerm => ({
  id: "t1",
  eventId: "e1",
  name: "Turnus",
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  paymentDueOn: null,
  priceCzk: 6900,
  roomMode: "GENDERED",
  roomCount: 0,
  capacity: 0,
  confirmedCount: 0,
  teamCount: 0,
  waitlistedCount: 0,
  toEvaluateCount: 0,
  cancelledAt: null,
  cancelReason: null,
  ...overrides,
})
const input = { name: " Turnus ", startsOn: "2027-07-12", endsOn: "2027-07-18", priceCzk: 6900 }

describe("TermsService", () => {
  const tx = {} as Transaction
  let repository: MockProxy<TermsRepository>
  let access: MockProxy<OrganizationAccessService>
  let meals: MockProxy<MealsService>
  let termStatus: MockProxy<TermStatusService>
  let eventSetup: MockProxy<EventSetupService>
  let stays: MockProxy<StayService>
  let service: TermsService

  beforeEach(() => {
    repository = mock<TermsRepository>()
    access = mock<OrganizationAccessService>()
    access.assertCanAccessEvent.mockResolvedValue({ organizationId: "org-a" })
    termStatus = mock<TermStatusService>()
    const unitOfWork = mock<UnitOfWork>()
    unitOfWork.forEvent.mockImplementation((_eventId, work) => work(tx))
    repository.findCreationContext.mockResolvedValue({ lastNumber: 0, isPaymentDateFixed: false })
    meals = mock<MealsService>()
    stays = mock<StayService>()
    eventSetup = mock<EventSetupService>()
    service = new TermsService(repository, access, termStatus, unitOfWork, meals, stays, eventSetup)
  })

  it("validates the replacement before changing stays and preserves the previous deadline", async () => {
    repository.findForUpdate.mockResolvedValue({
      ...term({ paymentDueOn: "2099-07-14" }),
      isPaymentDateFixed: true,
    })
    const moved = { ...input, startsOn: "2099-07-12", endsOn: "2099-07-18" }
    for (const paymentDueOn of [undefined, "2000-01-01", "2099-07-12"]) {
      await expect(
        service.update(organizer, "e1", "t1", { ...moved, paymentDueOn }),
      ).rejects.toMatchObject({ response: { statusCode: 400 } })
    }
    expect(stays.clearOutsideTerm).not.toHaveBeenCalled()
    expect(repository.update).not.toHaveBeenCalled()
    await service.update(organizer, "e1", "t1", { ...moved, paymentDueOn: "2099-07-11" })
    expect(repository.update).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "e1",
      "t1",
      expect.objectContaining({ startsOn: moved.startsOn }),
      { previousDueOn: "2099-07-14", paymentDueOn: "2099-07-11" },
    )
  })

  it.each([
    [false, "2099-07-14", "2099-07-12"],
    [true, "2099-07-11", "2099-07-12"],
    [true, "2099-07-14", "2000-01-01"],
  ] as const)(
    "keeps the existing deadline in fixed mode %s with due date %s and start %s",
    async (isPaymentDateFixed, paymentDueOn, startsOn) => {
      repository.findForUpdate.mockResolvedValue({ ...term({ paymentDueOn }), isPaymentDateFixed })
      await service.update(organizer, "e1", "t1", { ...input, startsOn, endsOn: startsOn })
      expect(repository.update).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        "e1",
        "t1",
        expect.objectContaining({ startsOn }),
        undefined,
      )
    },
  )

  it("lists active terms by date, then cancelled ones", async () => {
    repository.findByEvent.mockResolvedValue([
      term({ id: "c", startsOn: "2027-01-01", cancelledAt: new Date() }),
      term({ id: "b", startsOn: "2027-08-01" }),
      term({ id: "a", startsOn: "2027-07-01" }),
    ])
    const terms = await service.list(organizer, "e1")
    expect(terms.map(({ id }) => id)).toEqual(["a", "b", "c"])
  })

  it("trims the name and stores the term in the event's organization", async () => {
    repository.create.mockResolvedValue(term({}))
    await service.create(organizer, "e1", input)
    expect(repository.findCreationContext).toHaveBeenCalledWith(tx, "org-a", "e1")
    expect(eventSetup.preserveCompletedSetup).toHaveBeenCalledWith(tx, "e1", "org-a")
    expect(repository.create).toHaveBeenCalledWith(tx, "org-a", "e1", {
      ...input,
      name: "Turnus",
      number: 1,
    })
  })

  it("stores a blank name as no name", async () => {
    repository.create.mockResolvedValue(term({ name: null }))
    await service.create(organizer, "e1", { ...input, name: "   " })
    expect(repository.create).toHaveBeenCalledWith(tx, "org-a", "e1", {
      ...input,
      name: null,
      number: 1,
    })
    await service.create(organizer, "e1", {
      startsOn: input.startsOn,
      endsOn: input.endsOn,
      priceCzk: 1,
    })
    expect(repository.create).toHaveBeenLastCalledWith(tx, "org-a", "e1", {
      number: 1,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
      priceCzk: 1,
      name: null,
    })
  })

  it("does not create terms if the event is gone when the transaction reads it", async () => {
    repository.findCreationContext.mockResolvedValue(null)
    await expect(service.createSeries(organizer, "e1", [input])).rejects.toMatchObject({
      response: { statusCode: 403, code: "FORBIDDEN" },
    })
    expect(repository.createSeries).not.toHaveBeenCalled()
  })

  it("rejects an end before the start without touching the database", async () => {
    await expect(
      service.create(organizer, "e1", { ...input, endsOn: "2027-07-01" }),
    ).rejects.toMatchObject({ response: { code: "TERM_END_BEFORE_START" } })
    expect(repository.create).not.toHaveBeenCalled()
  })

  it("rejects a term longer than one year on create and update without touching the database (D-297)", async () => {
    const tooLong = { ...input, startsOn: "2027-07-01", endsOn: "2028-07-02" }
    await expect(service.create(organizer, "e1", tooLong)).rejects.toMatchObject({
      response: { statusCode: 400, code: "TERM_TOO_LONG" },
    })
    expect(repository.create).not.toHaveBeenCalled()
    repository.findForUpdate.mockResolvedValue({ ...term({}), isPaymentDateFixed: false })
    await expect(service.update(organizer, "e1", "t1", tooLong)).rejects.toMatchObject({
      response: { code: "TERM_TOO_LONG" },
    })
    expect(repository.update).not.toHaveBeenCalled()
  })

  it("treats a term of another event as forbidden", async () => {
    repository.findForUpdate.mockResolvedValue(null)
    await expect(service.update(organizer, "e1", "t1", input)).rejects.toMatchObject({
      response: { statusCode: 403, code: "FORBIDDEN" },
    })
  })

  it("does not change a cancelled term", async () => {
    repository.findById.mockResolvedValue(term({ cancelledAt: new Date() }))
    repository.findForUpdate.mockResolvedValue({
      ...term({ cancelledAt: new Date() }),
      isPaymentDateFixed: false,
    })
    await expect(service.update(organizer, "e1", "t1", input)).rejects.toMatchObject({
      response: { code: "TERM_CANCELLED" },
    })
    await expect(service.cancel(organizer, "e1", "t1", "důvod")).rejects.toMatchObject({
      response: { code: "TERM_CANCELLED" },
    })
  })

  it("only clears stays when a date changes and writes through the same transaction", async () => {
    repository.findForUpdate.mockResolvedValue({ ...term({}), isPaymentDateFixed: false })
    await service.update(organizer, "e1", "t1", { ...input, priceCzk: 9000 })
    expect(stays.clearOutsideTerm).not.toHaveBeenCalled()

    const changed = { ...input, startsOn: "2027-07-14" }
    await service.update(organizer, "e1", "t1", changed)
    const saved = { ...changed, name: "Turnus" }
    expect(stays.clearOutsideTerm).toHaveBeenCalledWith(tx, "org-a", "t1", saved, {
      id: organizer.id,
      name: organizer.name,
    })
    expect(repository.update).toHaveBeenLastCalledWith(tx, "org-a", "e1", "t1", saved, undefined)
  })

  describe("starts that can overtake the scheduled launch (D-400)", () => {
    beforeEach(() => jest.useFakeTimers({ now: new Date("2027-06-15T10:00:00Z") }))
    afterEach(() => jest.useRealTimers())

    it.each([
      ["a move to an earlier day", "2027-07-12", "2027-07-05", ["2027-07-05"]],
      ["a term starting today moved to the future", "2027-06-15", "2027-07-05", ["2027-07-05"]],
      ["an upcoming term moved to a later day", "2027-07-12", "2027-07-19", []],
    ])("passes on %s", async (_, from, startsOn, expected) => {
      const current = term({ startsOn: from, endsOn: "2027-07-25" })
      repository.findForUpdate.mockResolvedValue({ ...current, isPaymentDateFixed: false })
      await service.update(organizer, "e1", "t1", { ...input, startsOn, endsOn: "2027-07-25" })
      expect(eventSetup.rescheduleForNewStarts).toHaveBeenCalledWith(tx, "e1", expected, {
        registrationAt: undefined,
        previousRegistrationAt: undefined,
      })
    })
  })

  it("checks meal bounds and clears stays in the same transaction when shortened to one day", async () => {
    repository.findForUpdate.mockResolvedValue({ ...term({}), isPaymentDateFixed: false })
    const dates = { ...input, endsOn: input.startsOn }
    await service.update(organizer, "e1", "t1", dates)
    const saved = { ...dates, name: "Turnus" }
    expect(meals.assertCanUseSingleDay).toHaveBeenCalledWith(tx, "org-a", "e1", "t1")
    expect(stays.clearOutsideTerm).toHaveBeenCalledWith(tx, "org-a", "t1", saved, {
      id: organizer.id,
      name: organizer.name,
    })
    expect(repository.update).toHaveBeenCalledWith(tx, "org-a", "e1", "t1", saved)
  })

  it("cancels the term with its applications and trims the reason", async () => {
    repository.findById.mockResolvedValue(term({}))
    termStatus.cancelTerm.mockResolvedValue(3)
    const result = await service.cancel(organizer, "e1", "t1", "  Areál nedostupný ")
    expect(termStatus.cancelTerm).toHaveBeenCalledWith(organizer, "e1", "t1", "Areál nedostupný")
    expect(result.cancelledApplications).toBe(3)
  })

  it.each([undefined, "  "])("cancels without a reason (%j), stored as none", async (reason) => {
    repository.findById.mockResolvedValue(term({}))
    termStatus.cancelTerm.mockResolvedValue(0)
    await service.cancel(organizer, "e1", "t1", reason)
    expect(termStatus.cancelTerm).toHaveBeenCalledWith(organizer, "e1", "t1", null)
  })
})
