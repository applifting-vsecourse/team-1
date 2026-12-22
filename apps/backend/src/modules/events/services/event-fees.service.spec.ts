import { FeeTerm } from "@/modules/applications/domain/event-fee"
import { EventFeesRepository } from "@/modules/events/repositories/event-fees.repository"
import { Config } from "@/shared/config/config.service"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { EventFeesService } from "./event-fees.service"

const cancelled = (startsOn: string, cancelledOn: string, isTermCancelled: boolean): FeeTerm => ({
  status: "CANCELLED",
  startsOn: new Date(startsOn),
  isTermCancelled,
  history: [{ fromStatus: "CONFIRMED", toStatus: "CANCELLED", createdAt: new Date(cancelledOn) }],
})

describe(EventFeesService.name, () => {
  it("only fetches identities for relevant applications and weighs separate cancellations together", async () => {
    const earlier = cancelled("2027-07-01", "2027-06-30", true)
    const later = cancelled("2027-08-01", "2027-07-02", false)
    const repository = {
      findHeads: jest.fn().mockResolvedValue([
        {
          id: "event",
          organizationId: "org",
          organizationCreatedAt: new Date("2020-01-01"),
          modules: { payments: false, documentsLogistics: false, economics: false },
          hasCancelledTerm: true,
          firstTermStartsOn: later.startsOn,
        },
      ]),
      findApplicationTermFacts: jest.fn().mockResolvedValue([
        { id: "first", eventId: "event", terms: [earlier] },
        { id: "second", eventId: "event", terms: [later] },
        {
          id: "waitlist",
          eventId: "event",
          terms: [{ ...later, status: "WAITLISTED", history: [] }],
        },
      ]),
      findApplicationIdentities: jest.fn().mockResolvedValue(
        new Map([
          ["first", { firstName: "Jan", lastName: "Novák", birthDate: "2013-01-01" }],
          ["second", { firstName: " jan ", lastName: "novak", birthDate: "2013-01-01" }],
        ]),
      ),
    }
    const service = new EventFeesService(
      repository as unknown as EventFeesRepository,
      {} as OrganizationAccessService,
      { freeFirstEventFrom: "2027-01-01" } as Config,
    )

    const result = await service.byOrganization()
    expect(repository.findApplicationTermFacts).toHaveBeenCalledWith(["event"])
    expect(repository.findApplicationIdentities).toHaveBeenCalledWith(["first", "second"])
    expect(result.get("org")).toMatchObject([
      { participants: 1, feeCzk: 30, firstTermStartsOn: "2027-07-01" },
    ])
  })
})
