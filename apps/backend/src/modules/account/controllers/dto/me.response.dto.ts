import { Locale } from "@/core/email/locale"
import { Account } from "@/modules/account/domain/account"
import { AccountType } from "@/shared/auth/domain/identity"
import { ApiProperty } from "@nestjs/swagger"

export class OrganizationSummaryDto {
  @ApiProperty()
  id!: string

  @ApiProperty({ example: "Letní kemp z. s." })
  name!: string

  @ApiProperty({ description: "Whether the organization qualifies for a free first event." })
  firstEventEligible!: boolean
}

export class MeResponseDto {
  @ApiProperty()
  id!: string

  @ApiProperty({ example: "organizator@example.com" })
  email!: string

  @ApiProperty({ type: String, nullable: true })
  name!: string | null

  @ApiProperty({ enum: ["ORGANIZER", "PARTICIPANT", "ADMIN"] })
  accountType!: AccountType

  @ApiProperty({
    description: "Participant must choose a password first (US-04).",
  })
  mustSetPassword!: boolean

  @ApiProperty({
    enum: ["en", "cs"],
    nullable: true,
    description: "Preferred language (UI and e-mails); null until the user chooses one (D-069).",
  })
  locale!: Locale | null

  @ApiProperty({ type: [OrganizationSummaryDto] })
  organizations!: OrganizationSummaryDto[]

  @ApiProperty({
    description:
      "An invited organizer whose access was removed: the app explains it instead of onboarding.",
  })
  hasLostAccess!: boolean

  static fromDomain(account: Account): MeResponseDto {
    return {
      id: account.id,
      email: account.email,
      name: account.name,
      accountType: account.accountType,
      mustSetPassword: account.mustSetPassword,
      locale: account.locale,
      hasLostAccess: account.hasLostAccess,
      organizations: account.organizations,
    }
  }
}
