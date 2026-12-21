// Example unit test — the pattern to copy: mock the repository, test the service in isolation.
import { AccountRepository } from "@/modules/account/repositories/account.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { Config } from "@/shared/config/config.service"
import { mock, MockProxy } from "jest-mock-extended"
import { AccountService } from "./account.service"

describe("AccountService", () => {
  let repository: MockProxy<AccountRepository>
  let service: AccountService

  beforeEach(() => {
    repository = mock<AccountRepository>()
    service = new AccountService(
      repository,
      mock<Config>({ freeFirstEventFrom: "2026-12-21T00:00:00Z" }),
    )
  })

  it("returns an organizer with their organizations", async () => {
    repository.findOrganizationsOfMember.mockResolvedValue([
      { id: "org-a", name: "Letní kemp z. s.", createdAt: new Date("2020-01-01") },
    ])
    const organizer = new Identity("u1", "o@example.com", "Olga", "ORGANIZER", false)

    const account = await service.getAccount(organizer)

    expect(account).toMatchObject({
      accountType: "ORGANIZER",
      organizations: [{ id: "org-a", name: "Letní kemp z. s.", firstEventEligible: false }],
    })
    expect(repository.findOrganizationsOfMember).toHaveBeenCalledWith("u1")
  })

  it("does not look up organizations for a participant", async () => {
    const participant = new Identity("u2", "p@example.com", "Petr", "PARTICIPANT", true)

    const account = await service.getAccount(participant)

    expect(account).toMatchObject({ mustSetPassword: true, organizations: [] })
    expect(repository.findOrganizationsOfMember).not.toHaveBeenCalled()
  })

  it("saves name and language of the signed-in user and returns the new account", async () => {
    repository.updateProfile.mockResolvedValue({ name: "Eva Malá", locale: "cs" })
    const participant = new Identity("u2", "p@example.com", "Petr", "PARTICIPANT", false, "en")

    const account = await service.updateProfile(participant, { name: "Eva Malá", locale: "cs" })

    expect(repository.updateProfile).toHaveBeenCalledWith("u2", { name: "Eva Malá", locale: "cs" })
    expect(account).toMatchObject({
      id: "u2",
      email: "p@example.com",
      name: "Eva Malá",
      locale: "cs",
    })
  })

  it("leaves the language unset when only the name is saved", async () => {
    repository.updateProfile.mockResolvedValue({ name: "Eva Malá", locale: null })
    const participant = new Identity("u2", "p@example.com", "Petr", "PARTICIPANT", false)

    const account = await service.updateProfile(participant, { name: "Eva Malá" })

    expect(repository.updateProfile).toHaveBeenCalledWith("u2", { name: "Eva Malá" })
    expect(account.locale).toBeNull()
  })
})
