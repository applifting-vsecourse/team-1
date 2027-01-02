import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { RegistrationLaunchService } from "@/modules/applications/services/registration-launch.service"
import { ALL_MODULES_ON, NO_OPTIONAL_MODULES } from "@/modules/events/domain/event-modules"
import { StoredEvent } from "@/modules/events/domain/organizer-event"
import { EventsRepository } from "@/modules/events/repositories/events.repository"
import { SectionNotificationsRepository } from "@/modules/events/repositories/section-notifications.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { Config } from "@/shared/config/config.service"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { ForbiddenException } from "@nestjs/common"
import { mock, MockProxy } from "jest-mock-extended"
import { EventsService } from "./events.service"

const stored: StoredEvent = {
  id: "e1",
  organizationId: "org-a",
  organizationName: "Letní kemp z. s.",
  organizationContactEmail: null,
  name: "Letní kemp 2027",
  description: null,
  location: null,
  contactEmail: null,
  contactPhone: null,
  publishedInCatalog: false,
  photoFileName: null,
  publicToken: "token",
  createdAt: new Date("2027-01-01T10:00:00Z"),
  organizationEvents: { createdAt: new Date("2027-01-01"), events: [] },
  termCount: 0,
  termsWithoutRooms: 0,
  applicationCount: 0,
  billingStatus: "UNBILLED",
  evaluationMode: "AUTOMATIC",
  evaluationModePending: false,
  setupCompleted: false,
  registrationScheduleChanged: false,
  registrationLaunchBackfilled: false,
  scheduledRegistrationAt: null,
  registrationLaunchedAt: null,
  registrationPausedAt: null,
  registrationPausedByName: null,
  registrationPauseNote: null,
  modules: { payments: true, documentsLogistics: true, economics: true },
  cancellationStartsOn: null,
  cancellationTerms: null,
  paymentPeriodDays: 10,
  isPaymentDateFixed: false,
  automaticPaymentReminder: false,
  startsOn: null,
  endsOn: null,
  terms: [],
}
const organizer = new Identity("u1", "o@example.com", "Olga", "ORGANIZER", false)

describe("EventsService", () => {
  let repository: MockProxy<EventsRepository>
  let access: MockProxy<OrganizationAccessService>
  let unitOfWork: MockProxy<UnitOfWork>
  let sections: MockProxy<SectionNotificationsRepository>
  let service: EventsService

  beforeEach(() => {
    repository = mock<EventsRepository>()
    access = mock<OrganizationAccessService>()
    repository.create.mockResolvedValue(stored)
    repository.hasBankAccount.mockResolvedValue(true)
    repository.findOrganizationEvents.mockResolvedValue({
      ...stored.organizationEvents,
      events: [stored],
    })
    unitOfWork = mock<UnitOfWork>()
    unitOfWork.forEvent.mockImplementation((_eventId, work) => work({} as Transaction))
    unitOfWork.forOrganization.mockImplementation((_organizationId, work) =>
      work({} as Transaction),
    )
    access.assertCanAccessEvent.mockResolvedValue({ organizationId: "org-a" })
    sections = mock<SectionNotificationsRepository>()
    sections.findMembers.mockResolvedValue([organizer])
    sections.history.mockResolvedValue(new Map())
    service = new EventsService(
      repository,
      access,
      unitOfWork,
      mock<RegistrationLaunchService>(),
      sections,
      mock<Config>({ freeFirstEventFrom: "2026-12-21T00:00:00Z" }),
    )
  })

  it("gives the organization's first event every module (D-322)", async () => {
    access.getOrganizationIds.mockResolvedValue(["org-a"])
    repository.findOrganizationEvents.mockResolvedValue(stored.organizationEvents)

    await service.create(organizer, { name: "První" })

    expect(repository.create).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        modules: { payments: true, documentsLogistics: true, economics: true },
      }),
    )
  })

  it("creates an event in the only organization of the organizer with a fresh token", async () => {
    access.getOrganizationIds.mockResolvedValue(["org-a"])

    const event = await service.create(organizer, {
      name: "  Letní kemp 2027 ",
      description: "  ",
      location: "Lipno",
    })

    expect(repository.create).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        organizationId: "org-a",
        name: "Letní kemp 2027",
        description: null,
        location: "Lipno",
        publicToken: expect.stringMatching(/^[\w-]{20,}$/) as string,
        modules: NO_OPTIONAL_MODULES,
      }),
    )
    expect(event.applicationsOpen).toBe(false)
  })

  it("checks membership of a requested organization", async () => {
    access.assertCanAccessOrganization.mockRejectedValue(new ForbiddenException())

    await expect(
      service.create(organizer, { organizationId: "org-b", name: "X" }),
    ).rejects.toBeInstanceOf(ForbiddenException)
    expect(repository.create).not.toHaveBeenCalled()
  })

  it("blocks event creation until the organization's bank account is filled in", async () => {
    access.getOrganizationIds.mockResolvedValue(["org-a"])
    repository.hasBankAccount.mockResolvedValue(false)

    await expect(service.create(organizer, { name: "First event" })).rejects.toMatchObject({
      status: 403,
      response: { code: "ORGANIZATION_PROFILE_INCOMPLETE" },
    })
    expect(repository.create).not.toHaveBeenCalled()
  })

  it("asks for an organization when the organizer has several", async () => {
    access.getOrganizationIds.mockResolvedValue(["org-a", "org-b"])

    await expect(service.create(organizer, { name: "X" })).rejects.toMatchObject({ status: 400 })
  })

  it("rejects a blank name", async () => {
    await expect(service.create(organizer, { name: "   " })).rejects.toMatchObject({
      status: 400,
      response: { code: "VALIDATION_FAILED" },
    })
  })

  it("lists only events of the organizer's organizations", async () => {
    access.getOrganizationIds.mockResolvedValue(["org-a"])
    repository.findByOrganizations.mockResolvedValue([stored])

    await expect(service.list(organizer)).resolves.toHaveLength(1)
    expect(repository.findByOrganizations).toHaveBeenCalledWith(["org-a"])
  })

  it("refuses a foreign event before reading it", async () => {
    access.assertCanAccessEvent.mockRejectedValue(new ForbiddenException())

    await expect(service.get(organizer, "e9")).rejects.toBeInstanceOf(ForbiddenException)
    expect(repository.findById).not.toHaveBeenCalled()
  })

  it("reports an overdue scheduled launch later on the same Prague day", async () => {
    jest.useFakeTimers({ now: new Date("2027-01-01T11:00:00Z") })
    try {
      repository.findById.mockResolvedValue({
        ...stored,
        scheduledRegistrationAt: new Date("2027-01-01T10:00:00Z"),
      })

      await expect(service.get(organizer, "e1")).resolves.toMatchObject({
        registrationOverdue: true,
      })
    } finally {
      jest.useRealTimers()
    }
  })

  describe("public page (US-122)", () => {
    const page = {
      name: "Letní kemp Lipno 2027",
      description: "Týden v přírodě",
      location: "Lipno",
      contactEmail: "info@alpine.example",
      contactPhone: null,
      publishedInCatalog: true,
    }
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2])

    beforeEach(() => {
      access.assertCanAccessEvent.mockResolvedValue({ organizationId: "org-a" })
      repository.findById.mockResolvedValue(stored)
      repository.findPublicPage.mockResolvedValue(stored)
    })

    it("saves the content under the event's organization", async () => {
      await service.updatePublicPage(organizer, "e1", { ...page, name: " Letní kemp Lipno 2027 " })

      expect(repository.updatePublicPage).toHaveBeenCalledWith({}, "e1", "org-a", page)
    })

    it("refuses the catalog without description, place and contact e-mail", async () => {
      await expect(
        service.updatePublicPage(organizer, "e1", {
          ...page,
          description: " ",
          contactEmail: null,
        }),
      ).rejects.toMatchObject({ status: 400, response: { code: "PUBLIC_PAGE_INCOMPLETE" } })
      expect(repository.updatePublicPage).not.toHaveBeenCalled()
    })

    it("lets an incomplete page be saved while it stays out of the catalog", async () => {
      await service.updatePublicPage(organizer, "e1", {
        ...page,
        description: null,
        location: null,
        contactEmail: null,
        publishedInCatalog: false,
      })

      expect(repository.updatePublicPage).toHaveBeenCalled()
    })

    it("refuses a foreign event before saving anything", async () => {
      access.assertCanAccessEvent.mockRejectedValue(new ForbiddenException())

      await expect(service.updatePublicPage(organizer, "e9", page)).rejects.toBeInstanceOf(
        ForbiddenException,
      )
      await expect(service.savePhoto(organizer, "e9", png, "a.png")).rejects.toBeInstanceOf(
        ForbiddenException,
      )
      expect(repository.updatePublicPage).not.toHaveBeenCalled()
      expect(repository.savePhoto).not.toHaveBeenCalled()
    })

    it("stores a photo under the type its bytes have", async () => {
      await service.savePhoto(organizer, "e1", png, "lipno-2027.png")

      expect(repository.savePhoto).toHaveBeenCalledWith("e1", {
        fileName: "lipno-2027.png",
        contentType: "image/png",
        data: png,
      })
    })

    it("removes the photo of an event of the organizer", async () => {
      await service.deletePhoto(organizer, "e1")

      expect(repository.deletePhoto).toHaveBeenCalledWith("e1")
    })

    it("does not remove the photo of a foreign event", async () => {
      access.assertCanAccessEvent.mockRejectedValue(new ForbiddenException())

      await expect(service.deletePhoto(organizer, "e9")).rejects.toBeInstanceOf(ForbiddenException)
      expect(repository.deletePhoto).not.toHaveBeenCalled()
    })

    it("rejects a photo of another type or over the limit", async () => {
      await expect(
        service.savePhoto(organizer, "e1", Buffer.from("GIF89a"), "a.gif"),
      ).rejects.toMatchObject({ status: 415, response: { code: "PHOTO_INVALID_TYPE" } })
      await expect(service.savePhoto(organizer, "e1", {}, "a.png")).rejects.toMatchObject({
        status: 415,
      })
      const big = Buffer.alloc(2 * 1024 * 1024 + 1)
      png.copy(big)
      await expect(service.savePhoto(organizer, "e1", big, "a.png")).rejects.toMatchObject({
        status: 413,
        response: { code: "PHOTO_TOO_LARGE" },
      })
      expect(repository.savePhoto).not.toHaveBeenCalled()
    })
  })

  describe("cancellation start (#372)", () => {
    const day = (offset: number): string =>
      new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(
        new Date(Date.now() + offset * 86_400_000),
      )

    beforeEach(() => {
      access.assertCanAccessEvent.mockResolvedValue({ organizationId: "org-a" })
    })

    it("does not write an unchanged lapsed day again", async () => {
      repository.findById.mockResolvedValue({
        ...stored,
        cancellationStartsOn: "2020-01-01",
      })

      const event = await service.setCancellationStart(organizer, "e1", "2020-01-01")

      expect(event.cancellationStartsOn).toBe("2020-01-01")
      expect(repository.setCancellationStart).not.toHaveBeenCalled()
    })

    it("refuses another day in the past without writing", async () => {
      repository.findById.mockResolvedValue({
        ...stored,
        cancellationStartsOn: "2020-01-01",
      })

      await expect(service.setCancellationStart(organizer, "e1", "2020-01-02")).rejects.toThrow()
      expect(repository.setCancellationStart).not.toHaveBeenCalled()
    })

    it("writes today, a future day and a cleared date", async () => {
      repository.findById.mockResolvedValue(stored)

      await service.setCancellationStart(organizer, "e1", day(0))
      await service.setCancellationStart(organizer, "e1", day(30))

      expect(repository.setCancellationStart).toHaveBeenCalledWith("e1", "org-a", day(0))
      expect(repository.setCancellationStart).toHaveBeenCalledWith("e1", "org-a", day(30))
    })
  })

  describe("delete", () => {
    beforeEach(() => {
      access.assertCanAccessEvent.mockResolvedValue({ organizationId: "org-a" })
    })

    it("turns every module on in the next oldest event when the first one is deleted (D-322)", async () => {
      repository.deleteWithoutApplications.mockResolvedValue(true)
      repository.findOrganizationEvents.mockResolvedValue({
        ...stored.organizationEvents,
        events: [
          { id: "e3", createdAt: new Date("2026-03-01") },
          { id: "e2", createdAt: new Date("2026-02-01") },
        ],
      })
      repository.findModulesState.mockResolvedValue({
        modules: NO_OPTIONAL_MODULES,
        applicationCount: 0,
        billingStatus: "UNBILLED",
        organizationEvents: { createdAt: new Date("2027-01-01"), events: [] },
      })

      await service.delete(organizer, "e1")

      expect(repository.lock).toHaveBeenCalledWith({}, "e2")
      expect(repository.lock.mock.invocationCallOrder[0]).toBeLessThan(
        repository.findModulesState.mock.invocationCallOrder[0],
      )
      expect(repository.saveModules).toHaveBeenCalledWith({}, "e2", ALL_MODULES_ON)
    })

    it("changes no modules when the event has applications", async () => {
      repository.deleteWithoutApplications.mockResolvedValue(false)
      repository.findById.mockResolvedValue(stored)

      await expect(service.delete(organizer, "e1")).rejects.toMatchObject({ status: 409 })
      expect(repository.saveModules).not.toHaveBeenCalled()
    })
  })

  describe("setModules", () => {
    const allOn = { payments: true, documentsLogistics: true, economics: true }

    it("saves a module that goes off while nobody has applied", async () => {
      repository.findModulesState.mockResolvedValue({
        modules: allOn,
        applicationCount: 0,
        billingStatus: "UNBILLED",
        organizationEvents: { createdAt: new Date("2027-01-01"), events: [] },
      })
      repository.findById.mockResolvedValue(stored)

      await service.setModules(organizer, "e1", { ...allOn, economics: false })

      expect(repository.saveModules).toHaveBeenCalledWith({}, "e1", { ...allOn, economics: false })
    })

    it("refuses to switch a module off once an application exists", async () => {
      repository.findModulesState.mockResolvedValue({
        modules: allOn,
        applicationCount: 1,
        billingStatus: "UNBILLED",
        organizationEvents: { createdAt: new Date("2027-01-01"), events: [] },
      })

      await expect(
        service.setModules(organizer, "e1", { ...allOn, payments: false }),
      ).rejects.toMatchObject({ status: 409 })
      expect(repository.saveModules).not.toHaveBeenCalled()
    })

    it("refuses switching a module off in the organization's free event (D-322)", async () => {
      repository.findModulesState.mockResolvedValue({
        modules: allOn,
        applicationCount: 0,
        billingStatus: "UNBILLED",
        organizationEvents: { ...stored.organizationEvents, events: [stored] },
      })

      await expect(
        service.setModules(organizer, "e1", { ...allOn, economics: false }),
      ).rejects.toMatchObject({ status: 409, response: { code: "FREE_EVENT_MODULE_LOCKED" } })
      expect(repository.saveModules).not.toHaveBeenCalled()
    })

    it("switches a module on even with applications", async () => {
      repository.findModulesState.mockResolvedValue({
        modules: NO_OPTIONAL_MODULES,
        applicationCount: 4,
        billingStatus: "UNBILLED",
        organizationEvents: { createdAt: new Date("2027-01-01"), events: [] },
      })
      repository.findById.mockResolvedValue(stored)

      await service.setModules(organizer, "e1", { ...NO_OPTIONAL_MODULES, payments: true })

      expect(repository.saveModules).toHaveBeenCalled()
      expect(sections.findMembers).toHaveBeenCalledWith({}, "org-a")
      expect(sections.insertMarkers).toHaveBeenCalledWith({}, "e1", [
        { userId: organizer.id, section: "payments" },
      ])
    })
  })
})
