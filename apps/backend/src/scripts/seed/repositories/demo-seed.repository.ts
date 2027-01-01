import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { BillingDetails } from "@/modules/events/domain/billing-details"
import { createEvent, CreateEventParams } from "@/scripts/seed/seed/seed-database"

type DemoOrganization = {
  id: string
  name: string
  bankAccount: string
  contactEmail: string
  billing: BillingDetails
  memberIds: string[]
}

export class DemoSeedRepository {
  constructor(private readonly prisma: PrismaService) {}

  async organizationExists(id: string): Promise<boolean> {
    const organization = await this.prisma.organization.findUnique({
      where: { id },
      select: { id: true },
    })
    return organization !== null
  }

  run(work: (tx: Transaction) => Promise<void>): Promise<void> {
    // All five events and their applications must fit in one transaction on staging.
    return this.prisma.$transaction((tx) => work(tx as unknown as Transaction), {
      timeout: 2 * 60_000,
      maxWait: 30_000,
    })
  }

  async findOrganizationIds(
    tx: Transaction,
    name: string,
    organizerEmail: string,
  ): Promise<string[]> {
    const organizations = await prismaTransaction(tx).organization.findMany({
      where: {
        name,
        members: { some: { user: { email: organizerEmail, accountType: "ORGANIZER" } } },
      },
      select: { id: true },
      take: 2,
    })
    return organizations.map(({ id }) => id)
  }

  async deleteEvents(
    tx: Transaction,
    organizationId: string,
    publicTokens: string[],
  ): Promise<void> {
    await prismaTransaction(tx).event.deleteMany({
      where: { organizationId, publicToken: { in: publicTokens } },
    })
  }

  async createOrganization(tx: Transaction, organization: DemoOrganization): Promise<void> {
    const { billing, memberIds, ...data } = organization
    await prismaTransaction(tx).organization.create({
      data: {
        ...data,
        billingName: billing.name,
        billingIco: billing.ico,
        billingDic: billing.dic,
        billingStreet: billing.street,
        billingPostalCode: billing.postalCode,
        billingCity: billing.city,
        members: { create: memberIds.map((userId) => ({ userId })) },
      },
    })
  }

  async createCompletedEvent(tx: Transaction, params: CreateEventParams): Promise<string> {
    const client = prismaTransaction(tx)
    await createEvent(client, params)
    const { id } = await client.event.update({
      where: { publicToken: params.publicToken, organizationId: params.organizationId },
      data: { setupCompleted: true },
      select: { id: true },
    })
    return id
  }
}
