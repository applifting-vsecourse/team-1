import { PrismaService } from "@/core/prisma/prisma.service"
import { BillingDetails } from "@/modules/events/domain/billing-details"
import { Injectable } from "@nestjs/common"

export type OrganizationHead = {
  organizationId: string
  name: string
  createdAt: Date
  organizerCount: number
  billingDetails: BillingDetails
}

@Injectable()
export class AdminOrganizationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(organizationId?: string): Promise<OrganizationHead[]> {
    const rows = await this.prisma.organization.findMany({
      where: organizationId === undefined ? undefined : { id: organizationId },
      select: {
        id: true,
        name: true,
        createdAt: true,
        billingName: true,
        billingIco: true,
        billingDic: true,
        billingStreet: true,
        billingPostalCode: true,
        billingCity: true,
        _count: { select: { members: { where: { user: { accountType: "ORGANIZER" } } } } },
      },
    })

    return rows.map(({ id, name, createdAt, _count, ...billing }) => ({
      organizationId: id,
      name,
      createdAt,
      organizerCount: _count.members,
      billingDetails: {
        name: billing.billingName,
        ico: billing.billingIco,
        dic: billing.billingDic,
        street: billing.billingStreet,
        postalCode: billing.billingPostalCode,
        city: billing.billingCity,
      },
    }))
  }
}
